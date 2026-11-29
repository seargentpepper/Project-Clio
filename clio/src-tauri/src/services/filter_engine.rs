use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use crate::error::AppError;
use crate::models::workspace::{
    GoalFilterState, KeywordMatchMode, SavedFiltersPayload, SavedSmartFilter, SheetSummary,
    SmartFilterQuery, SortRuleKind, WorkspaceSortRules,
};

const CLIO_DIR_NAME: &str = ".clio";
const FILTERS_FILE_NAME: &str = "filters.json";
const SORT_RULES_FILE_NAME: &str = "sort-rules.json";
const MS_PER_DAY: f64 = 86_400_000.0;

#[derive(Debug, Serialize, Deserialize)]
struct PersistedFiltersFile {
    schema_version: u8,
    filters: Vec<SavedSmartFilter>,
}

#[derive(Debug, Serialize, Deserialize)]
struct PersistedSortRulesFile {
    schema_version: u8,
    rules: HashMap<String, SortRuleKind>,
}

pub fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0)
}

pub fn evaluate_filter<'a>(
    sheets: impl IntoIterator<Item = &'a SheetSummary>,
    query: &SmartFilterQuery,
    reference_now_ms: f64,
) -> Vec<SheetSummary> {
    let needle_keywords: Vec<String> = query
        .keywords
        .iter()
        .map(|k| k.trim().to_lowercase())
        .filter(|k| !k.is_empty())
        .collect();
    let needle_text = query
        .text
        .as_deref()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());
    let needle_status = query
        .status
        .as_deref()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());
    let min_modified_ms = query
        .modified_within_days
        .map(|days| reference_now_ms - (days as f64) * MS_PER_DAY);

    let mut matched = Vec::new();
    for sheet in sheets {
        if !needle_keywords.is_empty() {
            let sheet_kws: Vec<String> = sheet
                .metadata
                .keywords
                .iter()
                .map(|k| k.trim().to_lowercase())
                .collect();
            let kw_ok = match query.keyword_mode {
                KeywordMatchMode::All => needle_keywords
                    .iter()
                    .all(|need| sheet_kws.iter().any(|k| k == need)),
                KeywordMatchMode::Any => needle_keywords
                    .iter()
                    .any(|need| sheet_kws.iter().any(|k| k == need)),
                KeywordMatchMode::None => needle_keywords
                    .iter()
                    .all(|need| !sheet_kws.iter().any(|k| k == need)),
            };
            if !kw_ok {
                continue;
            }
        }

        if let Some(ref text) = needle_text {
            let in_title = sheet.title.to_lowercase().contains(text);
            let in_excerpt = sheet.excerpt.to_lowercase().contains(text);
            let in_name = sheet.file_name.to_lowercase().contains(text);
            if !in_title && !in_excerpt && !in_name {
                continue;
            }
        }

        if let Some(ref status) = needle_status {
            let sheet_status = sheet
                .metadata
                .status
                .as_deref()
                .map(|s| s.trim().to_lowercase());
            if sheet_status.as_deref() != Some(status.as_str()) {
                continue;
            }
        }

        match query.goal_state {
            GoalFilterState::Any => {}
            GoalFilterState::Pending => {
                let Some(goal) = sheet.metadata.goal else {
                    continue;
                };
                if goal == 0 || sheet.word_count >= goal {
                    continue;
                }
            }
            GoalFilterState::Met => {
                let Some(goal) = sheet.metadata.goal else {
                    continue;
                };
                if goal == 0 || sheet.word_count < goal {
                    continue;
                }
            }
        }

        if let Some(min_ms) = min_modified_ms {
            if sheet.modified_ms < min_ms {
                continue;
            }
        }

        matched.push(sheet.clone());
    }

    matched
}

fn write_clio_json_atomic(root: &Path, file_name: &str, bytes: &[u8]) -> Result<(), AppError> {
    let clio_dir = root.join(CLIO_DIR_NAME);
    fs::create_dir_all(&clio_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create .clio directory: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create .clio directory: {e}"))
        }
    })?;

    let target = clio_dir.join(file_name);
    let mut tmp = NamedTempFile::new_in(&clio_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create temp {file_name}: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create temp {file_name}: {e}"))
        }
    })?;
    tmp.write_all(bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing {file_name}: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing {file_name}: {e}")))?;
    tmp.persist(&target).map_err(|e| {
        if e.error.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!(
                "Permission denied persisting {file_name}: {}",
                e.error
            ))
        } else {
            AppError::atomic_write_failed(format!("Failed persisting {file_name}: {}", e.error))
        }
    })?;
    Ok(())
}

pub fn load_saved_filters(root: &Path) -> SavedFiltersPayload {
    let path = root.join(CLIO_DIR_NAME).join(FILTERS_FILE_NAME);
    if !path.is_file() {
        return SavedFiltersPayload {
            filters: Vec::new(),
            recovered_from_corruption: false,
        };
    }

    match fs::read(&path).and_then(|bytes| {
        serde_json::from_slice::<PersistedFiltersFile>(&bytes)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))
    }) {
        Ok(parsed) => SavedFiltersPayload {
            filters: parsed.filters,
            recovered_from_corruption: false,
        },
        Err(_) => SavedFiltersPayload {
            filters: Vec::new(),
            recovered_from_corruption: true,
        },
    }
}

pub fn save_saved_filters(
    root: &Path,
    filters: Vec<SavedSmartFilter>,
) -> Result<SavedFiltersPayload, AppError> {
    let payload = PersistedFiltersFile {
        schema_version: 1,
        filters: filters.clone(),
    };
    let bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| AppError::internal(format!("Failed serializing filters: {e}")))?;
    write_clio_json_atomic(root, FILTERS_FILE_NAME, &bytes)?;
    Ok(SavedFiltersPayload {
        filters,
        recovered_from_corruption: false,
    })
}

pub fn load_sort_rules(root: &Path) -> WorkspaceSortRules {
    let path = root.join(CLIO_DIR_NAME).join(SORT_RULES_FILE_NAME);
    if !path.is_file() {
        return WorkspaceSortRules::default();
    }

    match fs::read(&path).and_then(|bytes| {
        serde_json::from_slice::<PersistedSortRulesFile>(&bytes)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))
    }) {
        Ok(parsed) => WorkspaceSortRules {
            rules: parsed.rules,
        },
        Err(_) => WorkspaceSortRules::default(),
    }
}

pub fn set_sort_rule(
    root: &Path,
    folder_rel_path: &str,
    rule: SortRuleKind,
) -> Result<WorkspaceSortRules, AppError> {
    let mut current = load_sort_rules(root);
    if rule == SortRuleKind::Manual {
        current.rules.remove(folder_rel_path);
    } else {
        current.rules.insert(folder_rel_path.to_string(), rule);
    }

    let payload = PersistedSortRulesFile {
        schema_version: 1,
        rules: current.rules.clone(),
    };
    let bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| AppError::internal(format!("Failed serializing sort rules: {e}")))?;
    write_clio_json_atomic(root, SORT_RULES_FILE_NAME, &bytes)?;
    Ok(current)
}
