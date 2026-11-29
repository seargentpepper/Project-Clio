use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SpellIssue {
    pub word: String,
    pub from_utf16: u32,
    pub to_utf16: u32,
    pub suggestions: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SpellCheckResult {
    pub lang: String,
    pub dictionary_source: String,
    pub issues: Vec<SpellIssue>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SpellLanguageInfo {
    pub code: String,
    pub label: String,
    pub source: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct BackupEntry {
    pub file_name: String,
    pub full_path: String,
    pub size_bytes: u32,
    pub created_date: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct BackupResult {
    pub archive_path: String,
    pub file_name: String,
    pub files_included: u32,
    pub missed_files: Vec<String>,
    pub pruned_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ImportResult {
    pub target_path: String,
    pub created_sheets: Vec<String>,
    pub books_imported: u32,
    pub darlings_imported: u32,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ImportProgressEvent {
    pub stage: String,
    pub percent: u8,
    pub detail: String,
}
