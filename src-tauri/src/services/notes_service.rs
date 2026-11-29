use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::Path;

use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use crate::error::AppError;

const CLIO_DIR_NAME: &str = ".clio";
const NOTES_FILE: &str = "notes.json";

#[derive(Debug, Serialize, Deserialize)]
struct PersistedNotes {
    schema_version: u8,
    notes: BTreeMap<String, String>,
}

fn load_notes_map(root: &Path) -> BTreeMap<String, String> {
    let path = root.join(CLIO_DIR_NAME).join(NOTES_FILE);
    if !path.is_file() {
        return BTreeMap::new();
    }
    fs::read(&path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<PersistedNotes>(&bytes).ok())
        .map(|p| p.notes)
        .unwrap_or_default()
}

pub fn get_sheet_notes(root: &Path, sheet_key: &str) -> String {
    load_notes_map(root)
        .get(sheet_key)
        .cloned()
        .unwrap_or_default()
}

pub fn save_sheet_notes(root: &Path, sheet_key: &str, notes: &str) -> Result<String, AppError> {
    let clio_dir = root.join(CLIO_DIR_NAME);
    fs::create_dir_all(&clio_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create .clio dir: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create .clio dir: {e}"))
        }
    })?;

    let mut map = load_notes_map(root);
    if notes.trim().is_empty() {
        map.remove(sheet_key);
    } else {
        map.insert(sheet_key.to_string(), notes.to_string());
    }

    let payload = PersistedNotes {
        schema_version: 1,
        notes: map,
    };
    let bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| AppError::internal(format!("Failed serializing notes: {e}")))?;

    let target = clio_dir.join(NOTES_FILE);
    let mut tmp = NamedTempFile::new_in(&clio_dir).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create temp notes.json: {e}"))
    })?;
    tmp.write_all(&bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing notes.json: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing notes.json: {e}")))?;
    tmp.persist(&target).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting notes.json: {}", e.error))
    })?;
    Ok(notes.to_string())
}
