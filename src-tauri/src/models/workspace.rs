use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::error::AppError;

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

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct SheetDocument {
    pub summary: SheetSummary,
    pub body_markdown: String,
    pub disk_hash: String,
    pub read_only: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SheetSaveOutcome {
    Saved,
    ConflictResolved,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct SheetSaveResult {
    pub outcome: SheetSaveOutcome,
    pub new_hash: String,
    pub summary: SheetSummary,
    pub snapshot: WorkspaceSnapshot,
    pub conflict_rel_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ConflictResolvedEvent {
    pub original_rel_path: String,
    pub conflict_rel_path: String,
    pub conflict_file_name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct FolderNode {
    pub rel_path: String,
    pub name: String,
    pub children: Vec<FolderNode>,
    pub sheet_count: u32,
    pub total_sheet_count: u32,
    #[serde(default)]
    pub loaded: bool,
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

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct MoveItemResult {
    pub snapshot: WorkspaceSnapshot,
    pub new_rel_path: String,
    pub renamed_on_collision: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct WorkspaceDeltaEvent {
    pub snapshot: WorkspaceSnapshot,
    pub changed_paths: Vec<String>,
    #[serde(default)]
    pub root_id: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum MountStatus {
    Mounted,
    AlreadyMounted,
    OverlapsExisting,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct MountedWorkspaceSnapshot {
    pub root_id: String,
    pub root_path: String,
    pub root_name: String,
    pub tree: FolderNode,
    pub sheets: Vec<SheetSummary>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize, Type)]
pub struct SessionRootsPayload {
    pub roots: Vec<MountedWorkspaceSnapshot>,
    pub active_root_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct MountedWorkspacePayload {
    pub root_id: String,
    pub status: MountStatus,
    pub conflict_root_name: Option<String>,
    pub session: SessionRootsPayload,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum SortRuleKind {
    #[default]
    Manual,
    AlphaAsc,
    AlphaDesc,
    ModifiedDesc,
    WordCountDesc,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct WorkspaceSortRules {
    pub rules: HashMap<String, SortRuleKind>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum KeywordMatchMode {
    #[default]
    All,
    Any,
    None,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum GoalFilterState {
    #[default]
    Any,
    Pending,
    Met,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SmartFilterQuery {
    #[serde(default)]
    pub keywords: Vec<String>,
    #[serde(default)]
    pub keyword_mode: KeywordMatchMode,
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub goal_state: GoalFilterState,
    #[serde(default)]
    pub modified_within_days: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SavedSmartFilter {
    pub id: String,
    pub name: String,
    pub query: SmartFilterQuery,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SavedFiltersPayload {
    pub filters: Vec<SavedSmartFilter>,
    pub recovered_from_corruption: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Type)]
pub struct BatchSheetItem {
    pub rel_path: String,
    pub document: Option<SheetDocument>,
    pub error: Option<AppError>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Type)]
pub struct SplitSheetResult {
    pub snapshot: WorkspaceSnapshot,
    pub original_save: SheetSaveResult,
    pub new_sheet_document: SheetDocument,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SheetMetaPatch {
    #[serde(default)]
    pub goal: Option<u32>,
    #[serde(default)]
    pub clear_goal: bool,
    #[serde(default)]
    pub keywords: Option<Vec<String>>,
    #[serde(default)]
    pub synopsis: Option<String>,
    #[serde(default)]
    pub clear_synopsis: bool,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub clear_status: bool,
    #[serde(default)]
    pub bibliography: Option<String>,
    #[serde(default)]
    pub clear_bibliography: bool,
    #[serde(default)]
    pub csl_style: Option<String>,
    #[serde(default)]
    pub clear_csl_style: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Type)]
pub struct UpdateMetaResult {
    pub snapshot: WorkspaceSnapshot,
    pub summary: SheetSummary,
    pub new_hash: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct DailyCountEntry {
    pub date: String,
    pub net_words: i32,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct DailyCountsPayload {
    pub entries: Vec<DailyCountEntry>,
    pub today_words: i32,
    pub streak_days: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SnapshotKind {
    Manual,
    Daily,
    PreRestore,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SnapshotEntry {
    pub id: String,
    pub created_at_utc: String,
    pub kind: SnapshotKind,
    pub label: Option<String>,
    pub word_count: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum DiffSegmentKind {
    Equal,
    Insert,
    Delete,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct DiffSegment {
    pub kind: DiffSegmentKind,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SnapshotDiffResult {
    pub snapshot_id: String,
    pub snapshot_text: String,
    pub current_text: String,
    pub segments: Vec<DiffSegment>,
    pub added_words: u32,
    pub removed_words: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Type)]
pub struct RestoreSnapshotResult {
    pub snapshot: WorkspaceSnapshot,
    pub document: SheetDocument,
    pub backup_snapshot: SnapshotEntry,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct DarlingEntry {
    pub id: String,
    pub source_rel_path: String,
    pub markdown: String,
    pub created_at_utc: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct DarlingsPayload {
    pub entries: Vec<DarlingEntry>,
    pub recovered_from_corruption: bool,
}
