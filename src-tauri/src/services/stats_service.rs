use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::Path;

use chrono::{Duration, Local, NaiveDate};
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use crate::error::AppError;
use crate::models::workspace::{DailyCountEntry, DailyCountsPayload};

const CLIO_DIR_NAME: &str = ".clio";
const DAILY_COUNTS_FILE: &str = "daily-counts.json";

#[derive(Debug, Serialize, Deserialize)]
struct PersistedDailyCounts {
    schema_version: u8,
    counts: BTreeMap<String, i32>,
}

fn today_key() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

fn load_map(root: &Path) -> BTreeMap<String, i32> {
    let path = root.join(CLIO_DIR_NAME).join(DAILY_COUNTS_FILE);
    if !path.is_file() {
        return BTreeMap::new();
    }
    fs::read(&path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<PersistedDailyCounts>(&bytes).ok())
        .map(|p| p.counts)
        .unwrap_or_default()
}

fn write_map_atomic(root: &Path, counts: &BTreeMap<String, i32>) -> Result<(), AppError> {
    let clio_dir = root.join(CLIO_DIR_NAME);
    fs::create_dir_all(&clio_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create .clio dir: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create .clio dir: {e}"))
        }
    })?;
    let payload = PersistedDailyCounts {
        schema_version: 1,
        counts: counts.clone(),
    };
    let bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| AppError::internal(format!("Failed serializing daily counts: {e}")))?;

    let target = clio_dir.join(DAILY_COUNTS_FILE);
    let mut tmp = NamedTempFile::new_in(&clio_dir).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create temp daily-counts: {e}"))
    })?;
    tmp.write_all(&bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing daily-counts: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing daily-counts: {e}")))?;
    tmp.persist(&target).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting daily-counts: {}", e.error))
    })?;
    Ok(())
}

fn compute_streak(counts: &BTreeMap<String, i32>, today: NaiveDate) -> u32 {
    let mut streak = 0u32;
    let mut cursor = today;
    loop {
        let key = cursor.format("%Y-%m-%d").to_string();
        let words = counts.get(&key).copied().unwrap_or(0);
        if words > 0 {
            streak += 1;
            cursor -= Duration::days(1);
        } else {
            break;
        }
    }
    streak
}

pub fn get_daily_counts(root: &Path) -> DailyCountsPayload {
    let map = load_map(root);
    let today = Local::now().date_naive();
    let today_str = today.format("%Y-%m-%d").to_string();
    let today_words = map.get(&today_str).copied().unwrap_or(0);
    let streak_days = compute_streak(&map, today);
    let entries: Vec<DailyCountEntry> = map
        .into_iter()
        .rev()
        .take(30)
        .map(|(date, net_words)| DailyCountEntry { date, net_words })
        .collect();

    DailyCountsPayload {
        entries,
        today_words,
        streak_days,
    }
}

pub fn record_net_word_delta(root: &Path, delta: i32) -> Result<DailyCountsPayload, AppError> {
    if delta == 0 {
        return Ok(get_daily_counts(root));
    }
    let mut map = load_map(root);
    let key = today_key();
    let entry = map.entry(key).or_insert(0);
    *entry = entry.saturating_add(delta);
    write_map_atomic(root, &map)?;
    Ok(get_daily_counts(root))
}
