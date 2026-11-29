use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SheetMetadata {
    #[serde(default)]
    pub id: Option<String>,
    #[serde(default)]
    pub goal: Option<u32>,
    #[serde(default)]
    pub keywords: Vec<String>,
    #[serde(default)]
    pub synopsis: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub bibliography: Option<String>,
    #[serde(default)]
    pub csl_style: Option<String>,
    #[serde(default)]
    pub created_at: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct SheetSummary {
    pub rel_path: String,
    pub folder_rel_path: String,
    pub file_name: String,
    pub title: String,
    pub excerpt: String,
    pub word_count: u32,
    pub char_count: u32,
    pub modified_ms: f64,
    pub metadata: SheetMetadata,
    pub frontmatter_malformed: bool,
    pub is_cloud_placeholder: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct SheetPreview {
    pub summary: SheetSummary,
    pub body_markdown: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct FolderNode {
    pub rel_path: String,
    pub name: String,
    pub children: Vec<FolderNode>,
    pub sheet_count: u32,
    pub total_sheet_count: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct WorkspaceSnapshot {
    pub root_path: String,
    pub root_name: String,
    pub tree: FolderNode,
    pub sheets: Vec<SheetSummary>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct CreateSheetResult {
    pub snapshot: WorkspaceSnapshot,
    pub created_rel_path: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct RenameItemResult {
    pub snapshot: WorkspaceSnapshot,
    pub new_rel_path: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct WorkspaceDeltaEvent {
    pub snapshot: WorkspaceSnapshot,
    pub changed_paths: Vec<String>,
}
