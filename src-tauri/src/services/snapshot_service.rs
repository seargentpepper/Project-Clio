use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use similar::{ChangeTag, TextDiff};
use tempfile::NamedTempFile;
use unicode_segmentation::UnicodeSegmentation;

use crate::error::AppError;
use crate::models::workspace::{
    DiffSegment, DiffSegmentKind, SnapshotDiffResult, SnapshotEntry, SnapshotKind,
};

const CLIO_DIR_NAME: &str = ".clio";
const SNAPSHOTS_DIR_NAME: &str = "snapshots";
const INDEX_FILE_NAME: &str = "index.json";
const DAILY_RETENTION_DAYS: i64 = 30;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct StoredSnapshotMeta {
    id: String,
    created_at_utc: String,
    kind: SnapshotKind,
    label: Option<String>,
    word_count: u32,
    content_hash: String,
    file_name: String,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct SnapshotIndexFile {
    schema_version: u8,
    entries: Vec<StoredSnapshotMeta>,
}

fn sheet_bucket_key(rel_path: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(rel_path.as_bytes());
    let digest = hasher.finalize();
    let mut hex = String::with_capacity(16);
    for b in digest.iter().take(8) {
        hex.push_str(&format!("{b:02x}"));
    }
    hex
}

fn content_hash_hex(text: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(text.as_bytes());
    let digest = hasher.finalize();
    let mut hex = String::with_capacity(64);
    for b in digest.iter() {
        hex.push_str(&format!("{b:02x}"));
    }
    hex
}

fn count_words(text: &str) -> u32 {
    text.unicode_words().count() as u32
}

fn bucket_dir(root: &Path, rel_path: &str) -> PathBuf {
    root.join(CLIO_DIR_NAME)
        .join(SNAPSHOTS_DIR_NAME)
        .join(sheet_bucket_key(rel_path))
}

fn write_atomic_in(dir: &Path, target: &Path, bytes: &[u8]) -> Result<(), AppError> {
    fs::create_dir_all(dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create snapshot dir: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create snapshot dir: {e}"))
        }
    })?;
    let mut tmp = NamedTempFile::new_in(dir)
        .map_err(|e| AppError::atomic_write_failed(format!("Cannot create temp snapshot: {e}")))?;
    tmp.write_all(bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing snapshot: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing snapshot: {e}")))?;
    tmp.persist(target).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting snapshot: {}", e.error))
    })?;
    Ok(())
}

fn load_index(dir: &Path) -> SnapshotIndexFile {
    let path = dir.join(INDEX_FILE_NAME);
    if !path.is_file() {
        return SnapshotIndexFile {
            schema_version: 1,
            entries: Vec::new(),
        };
    }
    fs::read(&path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<SnapshotIndexFile>(&bytes).ok())
        .unwrap_or(SnapshotIndexFile {
            schema_version: 1,
            entries: Vec::new(),
        })
}

fn save_index(dir: &Path, index: &SnapshotIndexFile) -> Result<(), AppError> {
    let bytes = serde_json::to_vec_pretty(index)
        .map_err(|e| AppError::internal(format!("Failed serializing snapshot index: {e}")))?;
    write_atomic_in(dir, &dir.join(INDEX_FILE_NAME), &bytes)
}

fn to_public(meta: &StoredSnapshotMeta) -> SnapshotEntry {
    SnapshotEntry {
        id: meta.id.clone(),
        created_at_utc: meta.created_at_utc.clone(),
        kind: meta.kind,
        label: meta.label.clone(),
        word_count: meta.word_count,
    }
}

fn thin_daily_snapshots(dir: &Path, index: &mut SnapshotIndexFile, now: DateTime<Utc>) {
    let cutoff = now - Duration::days(DAILY_RETENTION_DAYS);
    let mut kept = Vec::with_capacity(index.entries.len());
    for entry in index.entries.drain(..) {
        let should_prune = if entry.kind == SnapshotKind::Daily {
            DateTime::parse_from_rfc3339(&entry.created_at_utc)
                .map(|dt| dt.with_timezone(&Utc) < cutoff)
                .unwrap_or(false)
        } else {
            false
        };
        if should_prune {
            let _ = fs::remove_file(dir.join(&entry.file_name));
        } else {
            kept.push(entry);
        }
    }
    index.entries = kept;
}

pub fn list_snapshots(root: &Path, rel_path: &str) -> Vec<SnapshotEntry> {
    let dir = bucket_dir(root, rel_path);
    let index = load_index(&dir);
    index.entries.iter().rev().map(to_public).collect()
}

pub fn take_snapshot_at(
    root: &Path,
    rel_path: &str,
    full_markdown: &str,
    kind: SnapshotKind,
    label: Option<String>,
    now: DateTime<Utc>,
) -> Result<SnapshotEntry, AppError> {
    let dir = bucket_dir(root, rel_path);
    let mut index = load_index(&dir);
    let hash = content_hash_hex(full_markdown);

    let id = ulid::Ulid::new().to_string();
    let kind_slug = match kind {
        SnapshotKind::Manual => "manual",
        SnapshotKind::Daily => "daily",
        SnapshotKind::PreRestore => "pre-restore",
    };
    let file_name = format!("{}-{kind_slug}.md", id);
    write_atomic_in(&dir, &dir.join(&file_name), full_markdown.as_bytes())?;

    let meta = StoredSnapshotMeta {
        id: id.clone(),
        created_at_utc: now.to_rfc3339(),
        kind,
        label: label.filter(|s| !s.trim().is_empty()),
        word_count: count_words(full_markdown),
        content_hash: hash,
        file_name,
    };
    let public = to_public(&meta);
    index.schema_version = 1;
    index.entries.push(meta);
    thin_daily_snapshots(&dir, &mut index, now);
    save_index(&dir, &index)?;
    Ok(public)
}

pub fn take_snapshot(
    root: &Path,
    rel_path: &str,
    full_markdown: &str,
    kind: SnapshotKind,
    label: Option<String>,
) -> Result<SnapshotEntry, AppError> {
    take_snapshot_at(root, rel_path, full_markdown, kind, label, Utc::now())
}

pub fn maybe_take_daily_snapshot(
    root: &Path,
    rel_path: &str,
    previous_disk_markdown: &str,
) -> Result<Option<SnapshotEntry>, AppError> {
    let now = Utc::now();
    let today_prefix = now.format("%Y-%m-%d").to_string();
    let dir = bucket_dir(root, rel_path);
    let index = load_index(&dir);
    let hash = content_hash_hex(previous_disk_markdown);

    let already_today = index
        .entries
        .iter()
        .any(|e| e.kind == SnapshotKind::Daily && e.created_at_utc.starts_with(&today_prefix));
    if already_today {
        return Ok(None);
    }

    if let Some(last) = index.entries.last() {
        if last.content_hash == hash {
            return Ok(None);
        }
    }

    take_snapshot_at(
        root,
        rel_path,
        previous_disk_markdown,
        SnapshotKind::Daily,
        None,
        now,
    )
    .map(Some)
}

pub fn read_snapshot_text(
    root: &Path,
    rel_path: &str,
    snapshot_id: &str,
) -> Result<String, AppError> {
    let dir = bucket_dir(root, rel_path);
    let index = load_index(&dir);
    let entry = index
        .entries
        .iter()
        .find(|e| e.id == snapshot_id)
        .ok_or_else(|| AppError::not_found(format!("Snapshot not found: '{snapshot_id}'")))?;
    let bytes = fs::read(dir.join(&entry.file_name))
        .map_err(|e| AppError::not_found(format!("Cannot read snapshot '{snapshot_id}': {e}")))?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

pub fn compute_snapshot_diff(
    root: &Path,
    rel_path: &str,
    snapshot_id: &str,
    current_text: &str,
) -> Result<SnapshotDiffResult, AppError> {
    let snapshot_text = read_snapshot_text(root, rel_path, snapshot_id)?;
    let diff = TextDiff::from_lines(snapshot_text.as_str(), current_text);

    let mut segments = Vec::new();
    let mut added_words = 0u32;
    let mut removed_words = 0u32;

    for change in diff.iter_all_changes() {
        let text = change.to_string();
        let kind = match change.tag() {
            ChangeTag::Equal => DiffSegmentKind::Equal,
            ChangeTag::Insert => {
                added_words = added_words.saturating_add(count_words(&text));
                DiffSegmentKind::Insert
            }
            ChangeTag::Delete => {
                removed_words = removed_words.saturating_add(count_words(&text));
                DiffSegmentKind::Delete
            }
        };
        segments.push(DiffSegment { kind, text });
    }

    Ok(SnapshotDiffResult {
        snapshot_id: snapshot_id.to_string(),
        snapshot_text,
        current_text: current_text.to_string(),
        segments,
        added_words,
        removed_words,
    })
}
