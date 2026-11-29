use std::fs;
use std::io::{Cursor, Write};
use std::path::{Path, PathBuf};

use chrono::Utc;
use tempfile::NamedTempFile;
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::error::AppError;
use crate::models::stage6::{BackupEntry, BackupResult};
use crate::services::cloud_guard::CloudDetector;
use crate::services::ignore_rules::should_ignore_dir_name;

pub const MAX_BACKUPS_TO_KEEP: usize = 14;
const BACKUP_PREFIX: &str = "clio-backup-";

fn backups_dir(workspace_root: &Path) -> PathBuf {
    workspace_root.join(".clio").join("backups")
}

fn should_skip_backup_entry(rel: &str, name: &str, is_dir: bool) -> bool {
    if is_dir {
        if rel == ".clio/backups"
            || rel.starts_with(".clio/backups/")
            || rel == ".clio/snapshots"
            || rel.starts_with(".clio/snapshots/")
        {
            return true;
        }
        if name == ".clio" {
            return false;
        }
        return should_ignore_dir_name(name);
    }

    let lower = name.to_lowercase();
    lower == ".ds_store"
        || lower == "thumbs.db"
        || lower == "desktop.ini"
        || lower.ends_with(".tmp")
        || lower.ends_with(".icloud")
        || lower.starts_with(".syncthing.")
}

fn write_zip_atomic(target: &Path, bytes: &[u8]) -> Result<(), AppError> {
    let parent = target
        .parent()
        .ok_or_else(|| AppError::invalid_path("Invalid backup path"))?;
    fs::create_dir_all(parent).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create backups directory: {e}"))
    })?;
    let mut tmp = NamedTempFile::new_in(parent).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create temp backup zip: {e}"))
    })?;
    tmp.write_all(bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing backup zip: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing backup zip: {e}")))?;
    tmp.persist(target).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting backup zip: {}", e.error))
    })?;
    Ok(())
}

fn prune_old_backups(dir: &Path, keep: usize) -> u32 {
    let mut names: Vec<String> = fs::read_dir(dir)
        .ok()
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with(BACKUP_PREFIX) && name.ends_with(".zip") {
                Some(name)
            } else {
                None
            }
        })
        .collect();
    names.sort();

    let mut pruned = 0u32;
    while names.len() > keep {
        if let Some(oldest) = names.first().cloned() {
            names.remove(0);
            if fs::remove_file(dir.join(&oldest)).is_ok() {
                pruned += 1;
            }
        }
    }
    pruned
}

pub fn create_backup(
    workspace_root: &Path,
    cloud_detector: &dyn CloudDetector,
) -> Result<BackupResult, AppError> {
    if !workspace_root.is_dir() {
        return Err(AppError::not_found("Workspace directory does not exist"));
    }

    let mut missed_files: Vec<String> = Vec::new();
    let mut files_included: u32 = 0;

    let mut buf = Cursor::new(Vec::new());
    {
        let mut zip = ZipWriter::new(&mut buf);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        let walker = WalkDir::new(workspace_root).into_iter().filter_entry(|e| {
            if e.depth() == 0 {
                return true;
            }
            let rel = e
                .path()
                .strip_prefix(workspace_root)
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_default();
            let name = e.file_name().to_string_lossy();
            !should_skip_backup_entry(&rel, &name, e.file_type().is_dir())
        });

        for entry_res in walker {
            let entry = match entry_res {
                Ok(e) => e,
                Err(err) => {
                    missed_files.push(format!("walk error ({err})"));
                    continue;
                }
            };
            if !entry.file_type().is_file() {
                continue;
            }
            let path = entry.path();
            let rel = match path.strip_prefix(workspace_root) {
                Ok(p) => p.to_string_lossy().replace('\\', "/"),
                Err(_) => continue,
            };

            if let Ok(meta) = entry.metadata() {
                if cloud_detector.is_cloud_placeholder(path, &meta) {
                    missed_files.push(format!("{rel} (cloud placeholder — skipped)"));
                    continue;
                }
            }

            match fs::read(path) {
                Ok(bytes) => {
                    if let Err(err) = zip.start_file(&rel, opts) {
                        missed_files.push(format!("{rel} (zip header error: {err})"));
                        continue;
                    }
                    if let Err(err) = zip.write_all(&bytes) {
                        missed_files.push(format!("{rel} (zip write error: {err})"));
                        continue;
                    }
                    files_included += 1;
                }
                Err(err) => {
                    missed_files.push(format!("{rel} ({err})"));
                }
            }
        }

        if !missed_files.is_empty() {
            let note = format!("{}\n", missed_files.join("\n"));
            zip.start_file("_left-out-of-this-backup.txt", opts)
                .map_err(|e| AppError::internal(format!("Failed writing backup note: {e}")))?;
            zip.write_all(note.as_bytes())
                .map_err(|e| AppError::internal(format!("Failed writing backup note: {e}")))?;
        }

        zip.finish()
            .map_err(|e| AppError::internal(format!("Failed finalizing backup zip: {e}")))?;
    }

    let archive_bytes = buf.into_inner();
    // Verify readability of zip before committing to disk
    ZipArchive::new(Cursor::new(&archive_bytes))
        .map_err(|e| AppError::internal(format!("Backup zip failed integrity readback: {e}")))?;

    let dir = backups_dir(workspace_root);
    let stamp = Utc::now().format("%Y-%m-%d-%H%M%S").to_string();
    let mut file_name = format!("{BACKUP_PREFIX}{stamp}.zip");
    let mut target = dir.join(&file_name);
    let mut suffix = 2u32;
    while target.exists() {
        file_name = format!("{BACKUP_PREFIX}{stamp}-{suffix}.zip");
        target = dir.join(&file_name);
        suffix += 1;
    }

    write_zip_atomic(&target, &archive_bytes)?;
    let pruned_count = prune_old_backups(&dir, MAX_BACKUPS_TO_KEEP);

    Ok(BackupResult {
        archive_path: target.to_string_lossy().into_owned(),
        file_name,
        files_included,
        missed_files,
        pruned_count,
    })
}

pub fn run_daily_backup_if_needed(
    workspace_root: &Path,
    cloud_detector: &dyn CloudDetector,
) -> Result<Option<BackupResult>, AppError> {
    let dir = backups_dir(workspace_root);
    let today_prefix = format!("{BACKUP_PREFIX}{}", Utc::now().format("%Y-%m-%d"));
    if dir.is_dir() {
        if let Ok(entries) = fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().into_owned();
                if name.starts_with(&today_prefix) && name.ends_with(".zip") {
                    return Ok(None);
                }
            }
        }
    }
    let res = create_backup(workspace_root, cloud_detector)?;
    Ok(Some(res))
}

pub fn list_backups(workspace_root: &Path) -> Result<Vec<BackupEntry>, AppError> {
    let dir = backups_dir(workspace_root);
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let mut entries = Vec::new();
    for item in fs::read_dir(&dir)
        .map_err(|e| AppError::internal(format!("Failed reading backups directory: {e}")))?
        .flatten()
    {
        let path = item.path();
        if !path.is_file() {
            continue;
        }
        let file_name = item.file_name().to_string_lossy().into_owned();
        if !file_name.starts_with(BACKUP_PREFIX) || !file_name.ends_with(".zip") {
            continue;
        }
        let size_bytes = item.metadata().map(|m| m.len() as u32).unwrap_or(0);
        let created_date = file_name
            .strip_prefix(BACKUP_PREFIX)
            .and_then(|rest| rest.get(0..10))
            .unwrap_or("")
            .to_string();
        entries.push(BackupEntry {
            file_name,
            full_path: path.to_string_lossy().into_owned(),
            size_bytes,
            created_date,
        });
    }
    entries.sort_by(|a, b| b.file_name.cmp(&a.file_name));
    Ok(entries)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;
    use std::io::Read;
    use tempfile::tempdir;

    struct FakeCloudDetector {
        cloud_names: HashSet<String>,
    }

    impl CloudDetector for FakeCloudDetector {
        fn is_cloud_placeholder(&self, path: &Path, _metadata: &fs::Metadata) -> bool {
            path.file_name()
                .and_then(|n| n.to_str())
                .map(|n| self.cloud_names.contains(n))
                .unwrap_or(false)
        }
    }

    #[test]
    fn backup_service_skips_cloud_placeholders_is_daily_idempotent_and_prunes_past_14() {
        let dir = tempdir().expect("dir");
        fs::write(dir.path().join("cap1.md"), "# Uno\n\nHola Clio.\n").expect("cap1");
        fs::write(dir.path().join("nube.md"), "placeholder").expect("nube");

        let detector = FakeCloudDetector {
            cloud_names: HashSet::from(["nube.md".to_string()]),
        };

        // First daily run creates zip
        let first = run_daily_backup_if_needed(dir.path(), &detector)
            .expect("daily 1")
            .expect("must create first backup");
        assert_eq!(first.files_included, 1);
        assert_eq!(first.missed_files.len(), 1);
        assert!(first.missed_files[0].contains("nube.md"));

        // Verify _left-out-of-this-backup.txt inside zip
        let zip_file = fs::File::open(&first.archive_path).expect("open zip");
        let mut archive = ZipArchive::new(zip_file).expect("archive");
        assert!(archive.by_name("cap1.md").is_ok());
        assert!(archive.by_name("nube.md").is_err());
        let mut left_out = String::new();
        archive
            .by_name("_left-out-of-this-backup.txt")
            .expect("left out file")
            .read_to_string(&mut left_out)
            .expect("read left out");
        assert!(left_out.contains("nube.md"));

        // Second daily run same day is idempotent (None)
        let second = run_daily_backup_if_needed(dir.path(), &detector).expect("daily 2");
        assert!(second.is_none());

        // Seed 15 old backups and verify manual backup prunes down to 14
        let bdir = backups_dir(dir.path());
        for day in 1..=15 {
            fs::write(
                bdir.join(format!("clio-backup-2025-01-{day:02}-000000.zip")),
                b"dummy",
            )
            .expect("seed old");
        }
        let manual = create_backup(dir.path(), &detector).expect("manual");
        assert!(manual.pruned_count >= 2);
        let listed = list_backups(dir.path()).expect("list");
        assert_eq!(listed.len(), MAX_BACKUPS_TO_KEEP);
    }
}
