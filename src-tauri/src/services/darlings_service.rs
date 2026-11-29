use std::fs;
use std::io::Write;
use std::path::Path;

use chrono::Utc;
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use crate::error::AppError;
use crate::models::workspace::{DarlingEntry, DarlingsPayload};

const CLIO_DIR_NAME: &str = ".clio";
const DARLINGS_FILE: &str = "darlings.json";

#[derive(Debug, Serialize, Deserialize)]
struct PersistedDarlings {
    schema_version: u8,
    entries: Vec<DarlingEntry>,
}

fn write_darlings_atomic(root: &Path, entries: &[DarlingEntry]) -> Result<(), AppError> {
    let clio_dir = root.join(CLIO_DIR_NAME);
    fs::create_dir_all(&clio_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create .clio dir: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create .clio dir: {e}"))
        }
    })?;
    let payload = PersistedDarlings {
        schema_version: 1,
        entries: entries.to_vec(),
    };
    let bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| AppError::internal(format!("Failed serializing darlings: {e}")))?;

    let target = clio_dir.join(DARLINGS_FILE);
    let mut tmp = NamedTempFile::new_in(&clio_dir).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create temp darlings.json: {e}"))
    })?;
    tmp.write_all(&bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing darlings.json: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing darlings.json: {e}")))?;
    tmp.persist(&target).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting darlings.json: {}", e.error))
    })?;
    Ok(())
}

pub fn list_darlings(root: &Path) -> DarlingsPayload {
    let path = root.join(CLIO_DIR_NAME).join(DARLINGS_FILE);
    if !path.is_file() {
        return DarlingsPayload {
            entries: Vec::new(),
            recovered_from_corruption: false,
        };
    }

    match fs::read(&path).and_then(|bytes| {
        serde_json::from_slice::<PersistedDarlings>(&bytes)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))
    }) {
        Ok(parsed) => DarlingsPayload {
            entries: parsed.entries,
            recovered_from_corruption: false,
        },
        Err(_) => DarlingsPayload {
            entries: Vec::new(),
            recovered_from_corruption: true,
        },
    }
}

pub fn stash_darling(
    root: &Path,
    source_rel_path: &str,
    markdown: &str,
) -> Result<DarlingEntry, AppError> {
    if markdown.trim().is_empty() {
        return Err(AppError::invalid_path(
            "Cannot stash empty selection in Darlings",
        ));
    }
    let mut current = list_darlings(root).entries;
    let entry = DarlingEntry {
        id: ulid::Ulid::new().to_string(),
        source_rel_path: source_rel_path.to_string(),
        markdown: markdown.to_string(),
        created_at_utc: Utc::now().to_rfc3339(),
    };
    current.insert(0, entry.clone());
    write_darlings_atomic(root, &current)?;
    Ok(entry)
}

pub fn delete_darling(root: &Path, id: &str) -> Result<DarlingsPayload, AppError> {
    let mut current = list_darlings(root).entries;
    current.retain(|e| e.id != id);
    write_darlings_atomic(root, &current)?;
    Ok(DarlingsPayload {
        entries: current,
        recovered_from_corruption: false,
    })
}
