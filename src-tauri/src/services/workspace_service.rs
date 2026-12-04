use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};
use std::time::UNIX_EPOCH;

use dashmap::DashMap;
use tempfile::NamedTempFile;

use crate::error::AppError;
use crate::models::workspace::{
    BatchSheetItem, CreateSheetResult, DailyCountsPayload, DarlingEntry, DarlingsPayload,
    FolderNode, MountStatus, MountedWorkspacePayload, MountedWorkspaceSnapshot, MoveItemResult,
    RenameItemResult, RestoreSnapshotResult, SavedFiltersPayload, SavedSmartFilter,
    SessionRootsPayload, SheetDocument, SheetMetaPatch, SheetMetadata, SheetPreview,
    SheetSaveOutcome, SheetSaveResult, SheetSummary, SmartFilterQuery, SnapshotDiffResult,
    SnapshotEntry, SnapshotKind, SortRuleKind, SplitSheetResult, UpdateMetaResult,
    WorkspaceSnapshot, WorkspaceSortRules,
};
use crate::services::cloud_guard::{CloudDetector, OsCloudDetector};
use crate::services::darlings_service::{delete_darling, list_darlings, stash_darling};
use crate::services::filter_engine::{
    evaluate_filter, load_saved_filters, load_sort_rules, now_ms, save_saved_filters,
    set_sort_rule as persist_sort_rule,
};
use crate::services::ignore_rules::{is_markdown_file, should_ignore_dir_name};
use crate::services::markdown_parser::{
    parse_markdown_document, patch_yaml_frontmatter, reassemble_document,
};
use crate::services::notes_service::{get_sheet_notes, save_sheet_notes};
use crate::services::order_resolver::{
    append_to_order_manifest_if_present, insert_after_in_order_manifest, natural_cmp,
    remove_from_order_manifest_if_present, sort_entries_for_dir, write_order_manifest_atomic,
};
use crate::services::path_guard::{
    format_scoped_rel_path, parse_scoped_rel_path, resolve_contained_path, to_rel_posix_path,
    validate_single_segment_name,
};
use crate::services::snapshot_service::{
    compute_snapshot_diff, list_snapshots, maybe_take_daily_snapshot, read_snapshot_text,
    take_snapshot,
};
use crate::services::stats_service::{get_daily_counts, record_net_word_delta};
use crate::services::write_fingerprints::WriteFingerprintRegistry;

fn clean_display_path(path: &Path) -> String {
    let raw = path.to_string_lossy();
    #[cfg(target_os = "windows")]
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        return stripped.to_string();
    }
    raw.into_owned()
}

fn modified_ms_from_meta(meta: &fs::Metadata) -> f64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0)
}

pub trait TrashProvider: Send + Sync {
    fn move_to_trash(&self, path: &Path) -> Result<(), String>;
}

pub struct SystemTrashProvider;

impl TrashProvider for SystemTrashProvider {
    fn move_to_trash(&self, path: &Path) -> Result<(), String> {
        trash::delete(path).map_err(|e| e.to_string())
    }
}

struct MountedRootState {
    root_id: String,
    canon_root: PathBuf,
    root_path: String,
    root_name: String,
    scoped: AtomicBool,
    sheets_index: DashMap<String, SheetSummary>,
    loaded_folders: RwLock<HashSet<String>>,
}

impl MountedRootState {
    fn is_scoped(&self) -> bool {
        self.scoped.load(Ordering::Relaxed)
    }

    fn set_scoped(&self, val: bool) {
        self.scoped.store(val, Ordering::Relaxed);
    }

    fn mark_folder_loaded(&self, folder_rel_path: &str) {
        if let Ok(mut guard) = self.loaded_folders.write() {
            guard.insert(folder_rel_path.to_string());
        }
    }

    fn is_folder_loaded(&self, folder_rel_path: &str) -> bool {
        self.loaded_folders
            .read()
            .map(|guard| guard.contains(folder_rel_path))
            .unwrap_or(false)
    }

    fn remove_prefix_from_index(&self, rel_path: &str) {
        let prefix = format!("{rel_path}/");
        self.sheets_index
            .retain(|k, _| k != rel_path && !k.starts_with(&prefix));
        if let Ok(mut guard) = self.loaded_folders.write() {
            guard.retain(|k| k != rel_path && !k.starts_with(&prefix));
        }
    }

    fn rename_prefix_in_index(&self, old_rel: &str, new_rel: &str) {
        let old_prefix = format!("{old_rel}/");
        let moved: Vec<(String, SheetSummary)> = self
            .sheets_index
            .iter()
            .filter(|entry| entry.key() == old_rel || entry.key().starts_with(&old_prefix))
            .map(|entry| (entry.key().clone(), entry.value().clone()))
            .collect();
        for (k, _) in &moved {
            self.sheets_index.remove(k);
        }
        for (_, mut summary) in moved {
            if let Some(rest) = summary.rel_path.strip_prefix(&old_prefix) {
                summary.rel_path = format!("{new_rel}/{rest}");
            }
            if summary.folder_rel_path == old_rel {
                summary.folder_rel_path = new_rel.to_string();
            } else if let Some(rest) = summary.folder_rel_path.strip_prefix(&old_prefix) {
                summary.folder_rel_path = format!("{new_rel}/{rest}");
            }
            self.sheets_index.insert(summary.rel_path.clone(), summary);
        }
        if let Ok(mut guard) = self.loaded_folders.write() {
            let updated: HashSet<String> = guard
                .iter()
                .map(|item| {
                    if item == old_rel {
                        new_rel.to_string()
                    } else if let Some(rest) = item.strip_prefix(&old_prefix) {
                        format!("{new_rel}/{rest}")
                    } else {
                        item.clone()
                    }
                })
                .collect();
            *guard = updated;
        }
    }
}

pub struct WorkspaceService {
    mounted_roots: RwLock<Vec<Arc<MountedRootState>>>,
    active_root_id: RwLock<Option<String>>,
    cloud_detector: Arc<dyn CloudDetector>,
    trash_provider: Arc<dyn TrashProvider>,
    fingerprints: WriteFingerprintRegistry,
}

impl Default for WorkspaceService {
    fn default() -> Self {
        Self::with_providers(Arc::new(OsCloudDetector), Arc::new(SystemTrashProvider))
    }
}

impl WorkspaceService {
    pub fn new(cloud_detector: Arc<dyn CloudDetector>) -> Self {
        Self::with_providers(cloud_detector, Arc::new(SystemTrashProvider))
    }

    pub fn with_providers(
        cloud_detector: Arc<dyn CloudDetector>,
        trash_provider: Arc<dyn TrashProvider>,
    ) -> Self {
        Self {
            mounted_roots: RwLock::new(Vec::new()),
            active_root_id: RwLock::new(None),
            cloud_detector,
            trash_provider,
            fingerprints: WriteFingerprintRegistry::default(),
        }
    }

    pub fn fingerprints(&self) -> &WriteFingerprintRegistry {
        &self.fingerprints
    }

    fn compute_root_id(canon_root: &Path) -> String {
        let display = clean_display_path(canon_root);
        #[cfg(target_os = "windows")]
        let key = display.to_ascii_lowercase();
        #[cfg(not(target_os = "windows"))]
        let key = display;
        let hex = WriteFingerprintRegistry::hash_hex(key.as_bytes());
        format!("r-{}", &hex[..10])
    }

    fn root_display_and_name(canon_root: &Path) -> (String, String) {
        let root_display = clean_display_path(canon_root);
        let root_name = canon_root
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|s| !s.is_empty())
            .map(ToOwned::to_owned)
            .unwrap_or_else(|| root_display.clone());
        (root_display, root_name)
    }

    fn active_root_state(&self) -> Option<Arc<MountedRootState>> {
        let active_id = self.active_root_id.read().ok().and_then(|g| g.clone());
        let roots = self.mounted_roots.read().ok()?;
        if let Some(ref target_id) = active_id {
            if let Some(found) = roots.iter().find(|r| &r.root_id == target_id) {
                return Some(Arc::clone(found));
            }
        }
        roots.first().cloned()
    }

    pub fn active_root(&self) -> Option<PathBuf> {
        self.active_root_state().map(|r| r.canon_root.clone())
    }

    pub fn active_root_id(&self) -> Option<String> {
        self.active_root_state().map(|r| r.root_id.clone())
    }

    pub fn resolve_root_for_path(&self, raw_rel: &str) -> Option<(PathBuf, String)> {
        if let Some((root_id, inner)) = parse_scoped_rel_path(raw_rel) {
            let roots = self.mounted_roots.read().ok()?;
            let found = roots.iter().find(|r| r.root_id == root_id)?;
            return Some((found.canon_root.clone(), inner.to_string()));
        }
        self.active_root().map(|r| (r, raw_rel.to_string()))
    }

    fn resolve_root_and_inner(
        &self,
        raw_rel: &str,
    ) -> Result<(Arc<MountedRootState>, String, bool), AppError> {
        if let Some((root_id, inner)) = parse_scoped_rel_path(raw_rel) {
            let roots = self
                .mounted_roots
                .read()
                .map_err(|_| AppError::internal("Mounted roots lock poisoned"))?;
            let found = roots.iter().find(|r| r.root_id == root_id).ok_or_else(|| {
                AppError::not_found(format!("Mounted workspace not found for root '{root_id}'"))
            })?;
            return Ok((Arc::clone(found), inner.to_string(), true));
        }
        let state = self
            .active_root_state()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        let scoped = state.is_scoped();
        Ok((state, raw_rel.to_string(), scoped))
    }

    pub fn cloud_detector(&self) -> &Arc<dyn CloudDetector> {
        &self.cloud_detector
    }

    pub fn indexed_sheet_count(&self) -> usize {
        self.mounted_roots
            .read()
            .map(|roots| roots.iter().map(|r| r.sheets_index.len()).sum())
            .unwrap_or(0)
    }

    fn scope_summary(root_id: &str, mut summary: SheetSummary, scoped: bool) -> SheetSummary {
        if scoped {
            summary.rel_path = format_scoped_rel_path(root_id, &summary.rel_path);
            summary.folder_rel_path = format_scoped_rel_path(root_id, &summary.folder_rel_path);
        }
        summary
    }

    fn scope_folder_node(root_id: &str, mut node: FolderNode, scoped: bool) -> FolderNode {
        if scoped {
            node.rel_path = format_scoped_rel_path(root_id, &node.rel_path);
            node.children = node
                .children
                .into_iter()
                .map(|c| Self::scope_folder_node(root_id, c, true))
                .collect();
        }
        node
    }

    fn scope_snapshot(
        root_id: &str,
        mut snapshot: WorkspaceSnapshot,
        scoped: bool,
    ) -> WorkspaceSnapshot {
        if scoped {
            snapshot.tree = Self::scope_folder_node(root_id, snapshot.tree, true);
            snapshot.sheets = snapshot
                .sheets
                .into_iter()
                .map(|s| Self::scope_summary(root_id, s, true))
                .collect();
        }
        snapshot
    }

    fn build_mounted_root_state(
        &self,
        canon_root: PathBuf,
        scoped: bool,
    ) -> Result<(Arc<MountedRootState>, WorkspaceSnapshot), AppError> {
        let snapshot = self.scan_root_light(&canon_root)?;
        let root_id = Self::compute_root_id(&canon_root);
        let (root_path, root_name) = Self::root_display_and_name(&canon_root);
        let sheets_index = DashMap::new();
        for sheet in &snapshot.sheets {
            sheets_index.insert(sheet.rel_path.clone(), sheet.clone());
        }
        let mut loaded = HashSet::new();
        loaded.insert(String::new());
        let state = Arc::new(MountedRootState {
            root_id,
            canon_root,
            root_path,
            root_name,
            scoped: AtomicBool::new(scoped),
            sheets_index,
            loaded_folders: RwLock::new(loaded),
        });
        Ok((state, snapshot))
    }

    pub fn open_workspace(&self, root_path: &Path) -> Result<WorkspaceSnapshot, AppError> {
        if !root_path.exists() || !root_path.is_dir() {
            return Err(AppError::not_found(format!(
                "Workspace directory not found: {}",
                root_path.display()
            )));
        }

        let canon_root = fs::canonicalize(root_path).map_err(|e| {
            AppError::not_found(format!(
                "Cannot canonicalize workspace directory '{}': {e}",
                root_path.display()
            ))
        })?;

        let (state, snapshot) = self.build_mounted_root_state(canon_root, false)?;
        let new_id = state.root_id.clone();

        if let Ok(mut guard) = self.mounted_roots.write() {
            *guard = vec![state];
        }
        if let Ok(mut guard) = self.active_root_id.write() {
            *guard = Some(new_id);
        }

        Ok(snapshot)
    }

    pub fn mount_folder(&self, root_path: &Path) -> Result<MountedWorkspacePayload, AppError> {
        if !root_path.exists() || !root_path.is_dir() {
            return Err(AppError::not_found(format!(
                "Workspace directory not found: {}",
                root_path.display()
            )));
        }

        let canon_root = fs::canonicalize(root_path).map_err(|e| {
            AppError::not_found(format!(
                "Cannot canonicalize workspace directory '{}': {e}",
                root_path.display()
            ))
        })?;

        if let Ok(roots) = self.mounted_roots.read() {
            for existing in roots.iter() {
                if existing.canon_root == canon_root {
                    let existing_id = existing.root_id.clone();
                    let conflict_name = existing.root_name.clone();
                    drop(roots);
                    if let Ok(mut active_guard) = self.active_root_id.write() {
                        *active_guard = Some(existing_id.clone());
                    }
                    return Ok(MountedWorkspacePayload {
                        root_id: existing_id,
                        status: MountStatus::AlreadyMounted,
                        conflict_root_name: Some(conflict_name),
                        session: self.list_mounted(),
                    });
                }
                if canon_root.starts_with(&existing.canon_root)
                    || existing.canon_root.starts_with(&canon_root)
                {
                    return Ok(MountedWorkspacePayload {
                        root_id: existing.root_id.clone(),
                        status: MountStatus::OverlapsExisting,
                        conflict_root_name: Some(existing.root_name.clone()),
                        session: self.list_mounted(),
                    });
                }
            }
        }

        let (state, _) = self.build_mounted_root_state(canon_root, true)?;
        let new_id = state.root_id.clone();

        if let Ok(mut roots) = self.mounted_roots.write() {
            for existing in roots.iter() {
                existing.set_scoped(true);
            }
            roots.push(state);
        }
        if let Ok(mut active_guard) = self.active_root_id.write() {
            *active_guard = Some(new_id.clone());
        }

        Ok(MountedWorkspacePayload {
            root_id: new_id,
            status: MountStatus::Mounted,
            conflict_root_name: None,
            session: self.list_mounted(),
        })
    }

    pub fn unmount_folder(&self, root_id: &str) -> Result<SessionRootsPayload, AppError> {
        let (removed, next_active) = {
            let mut roots = self
                .mounted_roots
                .write()
                .map_err(|_| AppError::internal("Mounted roots lock poisoned"))?;
            let before = roots.len();
            if root_id == "solo" && roots.len() == 1 && !roots[0].is_scoped() {
                roots.clear();
            } else {
                roots.retain(|r| r.root_id != root_id);
            }
            (
                roots.len() != before,
                roots.first().map(|r| r.root_id.clone()),
            )
        };

        if !removed {
            return Err(AppError::not_found(format!(
                "Mounted workspace not found for root '{root_id}'"
            )));
        }

        if let Ok(mut active_guard) = self.active_root_id.write() {
            if active_guard.as_deref() == Some(root_id) || next_active.is_none() {
                *active_guard = next_active;
            }
        }

        Ok(self.list_mounted())
    }

    pub fn list_mounted(&self) -> SessionRootsPayload {
        let snapshots = {
            let Ok(roots_guard) = self.mounted_roots.read() else {
                return SessionRootsPayload::default();
            };
            roots_guard.iter().cloned().collect::<Vec<_>>()
        };

        let mut mounted_snapshots = Vec::with_capacity(snapshots.len());
        for state in &snapshots {
            if let Ok(snap) = self.build_snapshot_from_root(state, true) {
                mounted_snapshots.push(MountedWorkspaceSnapshot {
                    root_id: state.root_id.clone(),
                    root_path: snap.root_path,
                    root_name: snap.root_name,
                    tree: snap.tree,
                    sheets: snap.sheets,
                });
            }
        }

        let active_root_id = self.active_root_id.read().ok().and_then(|g| g.clone());
        SessionRootsPayload {
            roots: mounted_snapshots,
            active_root_id,
        }
    }

    pub fn load_folder(
        &self,
        folder_rel_path: &str,
        recursive: bool,
    ) -> Result<WorkspaceSnapshot, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(folder_rel_path)?;
        let target_dir = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target_dir.exists() || !target_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Folder not found: '{folder_rel_path}'"
            )));
        }

        let norm_rel = to_rel_posix_path(&state.canon_root, &target_dir).unwrap_or_default();
        self.load_directory_into_root(&state, &target_dir, &norm_rel, recursive)?;
        self.build_snapshot_from_root(&state, scoped)
    }

    fn load_directory_into_root(
        &self,
        state: &MountedRootState,
        dir: &Path,
        dir_rel: &str,
        recursive: bool,
    ) -> Result<(), AppError> {
        self.reload_direct_folder_entries_in_root(state, dir_rel)?;
        state.mark_folder_loaded(dir_rel);

        if !recursive {
            return Ok(());
        }

        let read_dir = fs::read_dir(dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!(
                    "Cannot read directory '{}': {e}",
                    dir.display()
                ))
            } else {
                AppError::internal(format!("Failed reading directory '{}': {e}", dir.display()))
            }
        })?;

        let mut subdirs: Vec<(String, PathBuf)> = Vec::new();
        for entry_res in read_dir {
            let Ok(entry) = entry_res else {
                continue;
            };
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_symlink() || !ft.is_dir() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if !should_ignore_dir_name(&name) {
                subdirs.push((name, entry.path()));
            }
        }
        sort_entries_for_dir(dir, &mut subdirs, |(name, _)| name.as_str());

        for (_, sub_path) in subdirs {
            if let Some(sub_rel) = to_rel_posix_path(&state.canon_root, &sub_path) {
                self.load_directory_into_root(state, &sub_path, &sub_rel, true)?;
            }
        }
        Ok(())
    }

    pub fn refresh_active_workspace(&self) -> Result<WorkspaceSnapshot, AppError> {
        let state = self
            .active_root_state()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        let loaded: Vec<String> = state
            .loaded_folders
            .read()
            .map(|g| g.iter().cloned().collect())
            .unwrap_or_default();

        for folder_rel in loaded {
            self.reload_direct_folder_entries_in_root(&state, &folder_rel)?;
        }
        self.build_snapshot_from_root(&state, state.is_scoped())
    }

    fn apply_changed_paths_in_root(&self, state: &MountedRootState, changed_rel_paths: &[String]) {
        for rel in changed_rel_paths {
            let Ok(target) = resolve_contained_path(&state.canon_root, rel) else {
                continue;
            };
            if !target.exists() {
                state.remove_prefix_from_index(rel);
                continue;
            }
            if target.is_file() && is_markdown_file(&target) {
                let parent_rel = rel.rsplit_once('/').map(|(d, _)| d).unwrap_or("");
                if state.is_folder_loaded(parent_rel) {
                    self.upsert_sheet_in_root(state, &target);
                }
            } else if target.is_dir() && state.is_folder_loaded(rel) {
                let _ = self.reload_direct_folder_entries_in_root(state, rel);
            }
        }
    }

    pub fn refresh_changed_paths(
        &self,
        changed_rel_paths: &[String],
    ) -> Result<WorkspaceSnapshot, AppError> {
        let state = self
            .active_root_state()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        self.apply_changed_paths_in_root(&state, changed_rel_paths);
        self.build_snapshot_from_root(&state, state.is_scoped())
    }

    pub fn refresh_changed_paths_for_root(
        &self,
        root_id: &str,
        changed_rel_paths: &[String],
    ) -> Result<(WorkspaceSnapshot, Vec<String>), AppError> {
        let state = {
            let roots = self
                .mounted_roots
                .read()
                .map_err(|_| AppError::internal("Mounted roots lock poisoned"))?;
            roots
                .iter()
                .find(|r| r.root_id == root_id)
                .cloned()
                .ok_or_else(|| {
                    AppError::not_found(format!("Mounted workspace not found for root '{root_id}'"))
                })?
        };
        self.apply_changed_paths_in_root(&state, changed_rel_paths);
        let snapshot = self.build_snapshot_from_root(&state, true)?;
        let scoped_changed = changed_rel_paths
            .iter()
            .map(|p| format_scoped_rel_path(root_id, p))
            .collect();
        Ok((snapshot, scoped_changed))
    }

    pub fn create_folder(
        &self,
        parent_rel_path: &str,
        name: &str,
    ) -> Result<WorkspaceSnapshot, AppError> {
        let (state, inner_parent, scoped) = self.resolve_root_and_inner(parent_rel_path)?;
        let valid_name = validate_single_segment_name(name)?;
        let parent_dir = resolve_contained_path(&state.canon_root, &inner_parent)?;
        if !parent_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Parent folder not found: '{parent_rel_path}'"
            )));
        }

        let target = parent_dir.join(&valid_name);
        if target.exists() {
            return Err(AppError::already_exists(format!(
                "Folder already exists: '{valid_name}'"
            )));
        }

        fs::create_dir(&target).map_err(|e| match e.kind() {
            std::io::ErrorKind::AlreadyExists => {
                AppError::already_exists(format!("Folder already exists: '{valid_name}'"))
            }
            std::io::ErrorKind::PermissionDenied => {
                AppError::permission_denied(format!("Cannot create folder '{valid_name}': {e}"))
            }
            _ => AppError::internal(format!("Failed creating folder '{valid_name}': {e}")),
        })?;

        self.fingerprints.record_write(target.clone(), None);
        if let Some(new_rel) = to_rel_posix_path(&state.canon_root, &target) {
            state.mark_folder_loaded(&new_rel);
        }
        self.build_snapshot_from_root(&state, scoped)
    }

    pub fn create_sheet(
        &self,
        parent_rel_path: &str,
        name: &str,
    ) -> Result<CreateSheetResult, AppError> {
        let (state, inner_parent, scoped) = self.resolve_root_and_inner(parent_rel_path)?;
        let valid_base = validate_single_segment_name(name)?;
        let lower = valid_base.to_ascii_lowercase();
        let file_name = if lower.ends_with(".md") || lower.ends_with(".markdown") {
            valid_base
        } else {
            format!("{valid_base}.md")
        };

        let parent_dir = resolve_contained_path(&state.canon_root, &inner_parent)?;
        if !parent_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Parent folder not found: '{parent_rel_path}'"
            )));
        }

        let target = parent_dir.join(&file_name);
        if target.exists() {
            return Err(AppError::already_exists(format!(
                "Sheet already exists: '{file_name}'"
            )));
        }

        let title_stem = Path::new(&file_name)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&file_name);
        let initial_content = format!("# {title_stem}\n\n");
        let content_bytes = initial_content.as_bytes();

        let mut tmp = NamedTempFile::new_in(&parent_dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot create temp file: {e}"))
            } else {
                AppError::atomic_write_failed(format!("Cannot create temp file: {e}"))
            }
        })?;
        tmp.write_all(content_bytes).map_err(|e| {
            AppError::atomic_write_failed(format!("Failed writing temp sheet: {e}"))
        })?;
        tmp.as_file().sync_all().map_err(|e| {
            AppError::atomic_write_failed(format!("Failed syncing temp sheet: {e}"))
        })?;

        tmp.persist_noclobber(&target).map_err(|e| {
            if e.error.kind() == std::io::ErrorKind::AlreadyExists {
                AppError::already_exists(format!("Sheet already exists: '{file_name}'"))
            } else if e.error.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!(
                    "Permission denied persisting sheet: {}",
                    e.error
                ))
            } else {
                AppError::atomic_write_failed(format!("Failed persisting sheet: {}", e.error))
            }
        })?;

        self.fingerprints
            .record_write(target.clone(), Some(content_bytes));

        let inner_created_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Created sheet escaped workspace root"))?;
        self.upsert_sheet_in_root(&state, &target);
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let created_rel_path = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_created_rel)
        } else {
            inner_created_rel
        };

        Ok(CreateSheetResult {
            snapshot,
            created_rel_path,
        })
    }

    fn insert_after_in_folder_manifest(
        &self,
        parent_dir: &Path,
        after_name: &str,
        new_name: &str,
    ) -> Result<(), AppError> {
        let mut current_entries: Vec<String> = fs::read_dir(parent_dir)
            .map_err(|e| AppError::internal(format!("Failed reading parent dir: {e}")))?
            .filter_map(|entry| entry.ok())
            .filter_map(|entry| entry.file_name().to_str().map(ToOwned::to_owned))
            .filter(|name| !name.starts_with('.'))
            .collect();
        sort_entries_for_dir(parent_dir, &mut current_entries, |s| s.as_str());
        let order_bytes =
            insert_after_in_order_manifest(parent_dir, &current_entries, after_name, new_name)?;
        self.fingerprints
            .record_write(parent_dir.join(".order.json"), Some(&order_bytes));
        Ok(())
    }

    pub fn duplicate_sheet(&self, rel_path: &str) -> Result<CreateSheetResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        let meta = fs::metadata(&target)
            .map_err(|_| AppError::not_found(format!("Sheet not found: '{rel_path}'")))?;
        if !meta.is_file() {
            return Err(AppError::invalid_path(format!(
                "Path is not a file: '{rel_path}'"
            )));
        }
        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let disk_bytes = fs::read(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Failed reading sheet '{rel_path}': {e}"))
            }
        })?;

        let orig_file_name = target
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::invalid_path("Invalid sheet file name"))?
            .to_string();
        let orig_stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&orig_file_name)
            .to_string();
        let ext = target.extension().and_then(|s| s.to_str()).unwrap_or("md");

        let raw_text = String::from_utf8_lossy(&disk_bytes);
        let parsed = parse_markdown_document(&raw_text, &orig_stem);
        if parsed.frontmatter_malformed {
            return Err(AppError::malformed_frontmatter(format!(
                "Cannot duplicate '{rel_path}' while YAML frontmatter is malformed"
            )));
        }

        let parent_dir = target
            .parent()
            .ok_or_else(|| AppError::invalid_path("Sheet has no parent directory"))?;

        let mut new_file_name = format!("{orig_stem} (copia).{ext}");
        let mut new_path = parent_dir.join(&new_file_name);
        let mut suffix: u32 = 2;
        while new_path.exists() {
            new_file_name = format!("{orig_stem} (copia {suffix}).{ext}");
            new_path = parent_dir.join(&new_file_name);
            suffix = suffix.saturating_add(1);
        }

        Self::write_bytes_atomic(parent_dir, &new_path, &disk_bytes)?;
        self.fingerprints
            .record_write(new_path.clone(), Some(&disk_bytes));
        self.insert_after_in_folder_manifest(parent_dir, &orig_file_name, &new_file_name)?;

        let inner_created_rel = to_rel_posix_path(&state.canon_root, &new_path)
            .ok_or_else(|| AppError::invalid_path("Duplicated sheet escaped workspace root"))?;
        self.upsert_sheet_in_root(&state, &new_path);
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let created_rel_path = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_created_rel)
        } else {
            inner_created_rel
        };

        Ok(CreateSheetResult {
            snapshot,
            created_rel_path,
        })
    }

    pub fn create_sheet_after(
        &self,
        parent_rel_path: &str,
        after_file_name: &str,
        name: &str,
    ) -> Result<CreateSheetResult, AppError> {
        let (state, inner_parent, scoped) = self.resolve_root_and_inner(parent_rel_path)?;
        let valid_base = validate_single_segment_name(name)?;
        let lower = valid_base.to_ascii_lowercase();
        let requested_stem = if lower.ends_with(".md") || lower.ends_with(".markdown") {
            Path::new(&valid_base)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or(&valid_base)
                .to_string()
        } else {
            valid_base.clone()
        };
        let ext = if lower.ends_with(".markdown") {
            "markdown"
        } else {
            "md"
        };

        let parent_dir = resolve_contained_path(&state.canon_root, &inner_parent)?;
        if !parent_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Parent folder not found: '{parent_rel_path}'"
            )));
        }

        let mut file_name = format!("{requested_stem}.{ext}");
        let mut target = parent_dir.join(&file_name);
        let mut suffix: u32 = 2;
        while target.exists() {
            file_name = format!("{requested_stem} ({suffix}).{ext}");
            target = parent_dir.join(&file_name);
            suffix = suffix.saturating_add(1);
        }

        let initial_content = format!("# {requested_stem}\n\n");
        let content_bytes = initial_content.as_bytes();
        Self::write_bytes_atomic(&parent_dir, &target, content_bytes)?;
        self.fingerprints
            .record_write(target.clone(), Some(content_bytes));

        if !after_file_name.trim().is_empty() {
            self.insert_after_in_folder_manifest(&parent_dir, after_file_name, &file_name)?;
        }

        let inner_created_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Created sheet escaped workspace root"))?;
        self.upsert_sheet_in_root(&state, &target);
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let created_rel_path = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_created_rel)
        } else {
            inner_created_rel
        };

        Ok(CreateSheetResult {
            snapshot,
            created_rel_path,
        })
    }

    pub fn rename_item(
        &self,
        rel_path: &str,
        new_name: &str,
    ) -> Result<RenameItemResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Cannot rename workspace root"));
        }

        let valid_name = validate_single_segment_name(new_name)?;
        let source = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !source.exists() {
            return Err(AppError::not_found(format!("Item not found: '{rel_path}'")));
        }

        let was_dir = source.is_dir();
        let old_rel_path = to_rel_posix_path(&state.canon_root, &source)
            .ok_or_else(|| AppError::invalid_path("Item escaped workspace root"))?;

        let final_name = if source.is_file() && is_markdown_file(&source) {
            let lower = valid_name.to_ascii_lowercase();
            if lower.ends_with(".md") || lower.ends_with(".markdown") {
                valid_name
            } else {
                format!("{valid_name}.md")
            }
        } else {
            valid_name
        };

        let parent = source
            .parent()
            .ok_or_else(|| AppError::invalid_path("Cannot resolve parent directory"))?;
        let target = parent.join(&final_name);

        if target == source {
            let inner_new_rel = to_rel_posix_path(&state.canon_root, &target)
                .ok_or_else(|| AppError::invalid_path("Item escaped workspace root"))?;
            let snapshot = self.build_snapshot_from_root(&state, scoped)?;
            let new_rel_path = if scoped {
                format_scoped_rel_path(&state.root_id, &inner_new_rel)
            } else {
                inner_new_rel
            };
            return Ok(RenameItemResult {
                snapshot,
                new_rel_path,
            });
        }

        let is_case_only_rename = source
            .file_name()
            .and_then(|n| n.to_str())
            .map(|n| n.eq_ignore_ascii_case(&final_name))
            .unwrap_or(false);

        if target.exists() && !is_case_only_rename {
            return Err(AppError::already_exists(format!(
                "Target already exists: '{final_name}'"
            )));
        }

        let file_bytes = if source.is_file() {
            fs::read(&source).ok()
        } else {
            None
        };

        fs::rename(&source, &target).map_err(|e| match e.kind() {
            std::io::ErrorKind::AlreadyExists => {
                AppError::already_exists(format!("Target already exists: '{final_name}'"))
            }
            std::io::ErrorKind::PermissionDenied => {
                AppError::permission_denied(format!("Cannot rename '{rel_path}': {e}"))
            }
            _ => AppError::internal(format!("Failed renaming '{rel_path}': {e}")),
        })?;

        self.fingerprints.record_write(source, None);
        self.fingerprints
            .record_write(target.clone(), file_bytes.as_deref());

        let inner_new_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Renamed item escaped workspace root"))?;
        if was_dir {
            state.rename_prefix_in_index(&old_rel_path, &inner_new_rel);
        } else {
            state.sheets_index.remove(&old_rel_path);
            if is_markdown_file(&target) {
                self.upsert_sheet_in_root(&state, &target);
            }
        }
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let new_rel_path = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_new_rel)
        } else {
            inner_new_rel
        };

        Ok(RenameItemResult {
            snapshot,
            new_rel_path,
        })
    }

    pub fn trash_item(&self, rel_path: &str) -> Result<WorkspaceSnapshot, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Cannot trash workspace root"));
        }

        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() {
            return Err(AppError::not_found(format!("Item not found: '{rel_path}'")));
        }
        let norm_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Item escaped workspace root"))?;

        self.trash_provider.move_to_trash(&target).map_err(|err| {
            AppError::trash_failed(format!("Trash failed for '{rel_path}': {err}"))
        })?;

        self.fingerprints.record_write(target, None);
        state.remove_prefix_from_index(&norm_rel);
        self.build_snapshot_from_root(&state, scoped)
    }

    pub fn read_sheet_preview(&self, rel_path: &str) -> Result<SheetPreview, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Sheet path cannot be empty"));
        }

        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }

        let meta = fs::symlink_metadata(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot inspect sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}"))
            }
        })?;

        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let raw_bytes = fs::read(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Failed reading sheet '{rel_path}': {e}"))
            }
        })?;

        let raw_text = String::from_utf8_lossy(&raw_bytes);
        let file_name = target
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(&inner_rel)
            .to_string();
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&file_name);
        let parsed = parse_markdown_document(&raw_text, stem);

        let norm_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Sheet escaped workspace root"))?;
        let folder_rel_path = norm_rel
            .rsplit_once('/')
            .map(|(dir, _)| dir.to_string())
            .unwrap_or_default();

        let summary = Self::scope_summary(
            &state.root_id,
            SheetSummary {
                rel_path: norm_rel,
                folder_rel_path,
                file_name,
                title: parsed.title,
                excerpt: parsed.excerpt,
                word_count: parsed.word_count,
                char_count: parsed.char_count,
                modified_ms: modified_ms_from_meta(&meta),
                metadata: parsed.metadata,
                frontmatter_malformed: parsed.frontmatter_malformed,
                is_cloud_placeholder: false,
            },
            scoped,
        );

        Ok(SheetPreview {
            summary,
            body_markdown: parsed.body_markdown,
        })
    }

    pub fn read_sheet(&self, rel_path: &str) -> Result<SheetDocument, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Sheet path cannot be empty"));
        }

        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }

        let meta = fs::symlink_metadata(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot inspect sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}"))
            }
        })?;

        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let raw_bytes = fs::read(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Failed reading sheet '{rel_path}': {e}"))
            }
        })?;

        let disk_hash = WriteFingerprintRegistry::hash_hex(&raw_bytes);
        let raw_text = String::from_utf8_lossy(&raw_bytes);
        let file_name = target
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(&inner_rel)
            .to_string();
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&file_name);
        let parsed = parse_markdown_document(&raw_text, stem);

        let norm_rel = to_rel_posix_path(&state.canon_root, &target)
            .ok_or_else(|| AppError::invalid_path("Sheet escaped workspace root"))?;
        let folder_rel_path = norm_rel
            .rsplit_once('/')
            .map(|(dir, _)| dir.to_string())
            .unwrap_or_default();

        let read_only = parsed.frontmatter_malformed;
        let summary = Self::scope_summary(
            &state.root_id,
            SheetSummary {
                rel_path: norm_rel,
                folder_rel_path,
                file_name,
                title: parsed.title,
                excerpt: parsed.excerpt,
                word_count: parsed.word_count,
                char_count: parsed.char_count,
                modified_ms: modified_ms_from_meta(&meta),
                metadata: parsed.metadata,
                frontmatter_malformed: parsed.frontmatter_malformed,
                is_cloud_placeholder: false,
            },
            scoped,
        );

        Ok(SheetDocument {
            summary,
            body_markdown: parsed.body_markdown,
            disk_hash,
            read_only,
        })
    }

    pub fn save_sheet(
        &self,
        rel_path: &str,
        body_markdown: &str,
        expected_hash: &str,
    ) -> Result<SheetSaveResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Sheet path cannot be empty"));
        }

        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }

        let meta = fs::symlink_metadata(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot inspect sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}"))
            }
        })?;

        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let disk_bytes = fs::read(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Failed reading sheet '{rel_path}': {e}"))
            }
        })?;

        let actual_hash = WriteFingerprintRegistry::hash_hex(&disk_bytes);
        let raw_text = String::from_utf8_lossy(&disk_bytes);
        let file_name = target
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(&inner_rel)
            .to_string();
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&file_name);
        let ext = target.extension().and_then(|s| s.to_str()).unwrap_or("md");
        let parsed_disk = parse_markdown_document(&raw_text, stem);

        if parsed_disk.frontmatter_malformed {
            return Err(AppError::malformed_frontmatter(format!(
                "Cannot save '{rel_path}' while YAML frontmatter is malformed"
            )));
        }

        let assembled =
            reassemble_document(parsed_disk.raw_frontmatter_prefix.as_deref(), body_markdown);
        let final_bytes = assembled.as_bytes();
        let parent_dir = target
            .parent()
            .ok_or_else(|| AppError::invalid_path("Sheet has no parent directory"))?;

        let mut outcome = SheetSaveOutcome::Saved;
        let mut conflict_rel_path: Option<String> = None;
        let mut conflict_target_path: Option<PathBuf> = None;

        if !expected_hash.is_empty() && actual_hash != expected_hash && final_bytes != disk_bytes {
            let stamp = chrono::Local::now().format("%Y-%m-%d %H-%M-%S").to_string();
            let mut candidate = parent_dir.join(format!("{stem} (conflicto {stamp}).{ext}"));
            let mut suffix: u32 = 2;
            while candidate.exists() {
                candidate = parent_dir.join(format!("{stem} (conflicto {stamp}-{suffix}).{ext}"));
                suffix = suffix.saturating_add(1);
            }

            Self::write_bytes_atomic(parent_dir, &candidate, &disk_bytes)?;
            self.fingerprints
                .record_write(candidate.clone(), Some(&disk_bytes));
            conflict_rel_path = to_rel_posix_path(&state.canon_root, &candidate).map(|p| {
                if scoped {
                    format_scoped_rel_path(&state.root_id, &p)
                } else {
                    p
                }
            });
            conflict_target_path = Some(candidate);
            outcome = SheetSaveOutcome::ConflictResolved;
        }

        let prev_word_count = parsed_disk.word_count;
        if final_bytes != disk_bytes {
            // Take automatic daily snapshot of previous disk content before first edit of the day
            let _ = maybe_take_daily_snapshot(&state.canon_root, &inner_rel, &raw_text);
            Self::write_bytes_atomic(parent_dir, &target, final_bytes)?;
            self.fingerprints
                .record_write(target.clone(), Some(final_bytes));
        }

        let new_hash = WriteFingerprintRegistry::hash_hex(final_bytes);
        if let Some(ref conflict_path) = conflict_target_path {
            self.upsert_sheet_in_root(&state, conflict_path);
        }
        let summary_raw = self.upsert_sheet_in_root(&state, &target).ok_or_else(|| {
            AppError::not_found(format!("Saved sheet missing from index: '{rel_path}'"))
        })?;
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;

        if final_bytes != disk_bytes {
            let delta = summary_raw.word_count as i32 - prev_word_count as i32;
            if delta != 0 {
                let _ = record_net_word_delta(&state.canon_root, delta);
            }
        }

        let summary = Self::scope_summary(&state.root_id, summary_raw, scoped);

        Ok(SheetSaveResult {
            outcome,
            new_hash,
            summary,
            snapshot,
            conflict_rel_path,
        })
    }

    pub fn set_folder_order(
        &self,
        folder_rel_path: &str,
        ordered_names: Vec<String>,
    ) -> Result<WorkspaceSnapshot, AppError> {
        let (state, inner_folder, scoped) = self.resolve_root_and_inner(folder_rel_path)?;
        let folder_dir = resolve_contained_path(&state.canon_root, &inner_folder)?;
        if !folder_dir.exists() || !folder_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Folder not found: '{folder_rel_path}'"
            )));
        }

        let mut validated = Vec::with_capacity(ordered_names.len());
        for raw_name in ordered_names {
            let clean = validate_single_segment_name(&raw_name)?;
            if !validated.contains(&clean) {
                validated.push(clean);
            }
        }

        let bytes = write_order_manifest_atomic(&folder_dir, &validated)?;
        self.fingerprints
            .record_write(folder_dir.join(".order.json"), Some(&bytes));

        self.build_snapshot_from_root(&state, scoped)
    }

    pub fn move_sheet(
        &self,
        source_rel_path: &str,
        target_folder_rel_path: &str,
    ) -> Result<MoveItemResult, AppError> {
        let (src_state, src_inner, src_scoped) = self.resolve_root_and_inner(source_rel_path)?;
        let (dst_state, dst_inner, dst_scoped) =
            self.resolve_root_and_inner(target_folder_rel_path)?;
        if src_state.root_id != dst_state.root_id {
            return Err(AppError::invalid_path(
                "Cannot move items across different mounted folders",
            ));
        }
        let scoped = src_scoped || dst_scoped;
        if src_inner.trim().is_empty() {
            return Err(AppError::invalid_path("Source sheet path cannot be empty"));
        }

        let source = resolve_contained_path(&src_state.canon_root, &src_inner)?;
        if !source.exists() || !source.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{source_rel_path}'"
            )));
        }

        let target_dir = resolve_contained_path(&src_state.canon_root, &dst_inner)?;
        if !target_dir.exists() || !target_dir.is_dir() {
            return Err(AppError::not_found(format!(
                "Target folder not found: '{target_folder_rel_path}'"
            )));
        }

        let old_rel = to_rel_posix_path(&src_state.canon_root, &source)
            .ok_or_else(|| AppError::invalid_path("Sheet escaped workspace root"))?;
        let source_parent = source
            .parent()
            .ok_or_else(|| AppError::invalid_path("Cannot resolve parent directory"))?;
        let orig_file_name = source
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::invalid_path("Invalid source file name"))?
            .to_string();

        if source_parent == target_dir {
            let snapshot = self.build_snapshot_from_root(&src_state, scoped)?;
            let new_rel_path = if scoped {
                format_scoped_rel_path(&src_state.root_id, &old_rel)
            } else {
                old_rel
            };
            return Ok(MoveItemResult {
                snapshot,
                new_rel_path,
                renamed_on_collision: false,
            });
        }

        let stem = source
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&orig_file_name);
        let ext = source.extension().and_then(|s| s.to_str()).unwrap_or("md");

        let mut dest_name = orig_file_name.clone();
        let mut dest_path = target_dir.join(&dest_name);
        let mut renamed_on_collision = false;
        let mut suffix: u32 = 2;
        while dest_path.exists() {
            renamed_on_collision = true;
            dest_name = format!("{stem} ({suffix}).{ext}");
            dest_path = target_dir.join(&dest_name);
            suffix = suffix.saturating_add(1);
        }

        let file_bytes = fs::read(&source).ok();
        fs::rename(&source, &dest_path).map_err(|e| match e.kind() {
            std::io::ErrorKind::PermissionDenied => {
                AppError::permission_denied(format!("Cannot move '{source_rel_path}': {e}"))
            }
            _ => AppError::atomic_write_failed(format!("Failed moving '{source_rel_path}': {e}")),
        })?;

        self.fingerprints.record_write(source.clone(), None);
        self.fingerprints
            .record_write(dest_path.clone(), file_bytes.as_deref());

        if let Some(src_order_bytes) =
            remove_from_order_manifest_if_present(source_parent, &orig_file_name)?
        {
            self.fingerprints
                .record_write(source_parent.join(".order.json"), Some(&src_order_bytes));
        }
        if let Some(dst_order_bytes) = append_to_order_manifest_if_present(&target_dir, &dest_name)?
        {
            self.fingerprints
                .record_write(target_dir.join(".order.json"), Some(&dst_order_bytes));
        }

        src_state.sheets_index.remove(&old_rel);
        let target_folder_norm =
            to_rel_posix_path(&src_state.canon_root, &target_dir).unwrap_or_default();
        if src_state.is_folder_loaded(&target_folder_norm) && is_markdown_file(&dest_path) {
            self.upsert_sheet_in_root(&src_state, &dest_path);
        }

        let inner_new_rel = to_rel_posix_path(&src_state.canon_root, &dest_path)
            .ok_or_else(|| AppError::invalid_path("Moved sheet escaped workspace root"))?;
        let snapshot = self.build_snapshot_from_root(&src_state, scoped)?;
        let new_rel_path = if scoped {
            format_scoped_rel_path(&src_state.root_id, &inner_new_rel)
        } else {
            inner_new_rel
        };

        Ok(MoveItemResult {
            snapshot,
            new_rel_path,
            renamed_on_collision,
        })
    }

    pub fn query_smart_filter(
        &self,
        query: &SmartFilterQuery,
    ) -> Result<Vec<SheetSummary>, AppError> {
        let roots: Vec<Arc<MountedRootState>> = self
            .mounted_roots
            .read()
            .map(|g| g.iter().cloned().collect())
            .unwrap_or_default();
        if roots.is_empty() {
            return Err(AppError::not_found("No active workspace opened"));
        }

        let mut matched = Vec::new();
        for state in &roots {
            let scoped = state.is_scoped();
            let root_sheets: Vec<SheetSummary> = state
                .sheets_index
                .iter()
                .map(|entry| entry.value().clone())
                .collect();
            for summary in evaluate_filter(&root_sheets, query, now_ms()) {
                matched.push(Self::scope_summary(&state.root_id, summary, scoped));
            }
        }
        matched.sort_by(|a, b| natural_cmp(&a.rel_path, &b.rel_path));
        Ok(matched)
    }

    pub fn list_saved_filters(&self) -> Result<SavedFiltersPayload, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        Ok(load_saved_filters(&root))
    }

    pub fn save_all_filters(
        &self,
        filters: Vec<SavedSmartFilter>,
    ) -> Result<SavedFiltersPayload, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        save_saved_filters(&root, filters)
    }

    pub fn get_sort_rules(&self) -> Result<WorkspaceSortRules, AppError> {
        let roots: Vec<Arc<MountedRootState>> = self
            .mounted_roots
            .read()
            .map(|g| g.iter().cloned().collect())
            .unwrap_or_default();
        if roots.is_empty() {
            return Err(AppError::not_found("No active workspace opened"));
        }
        let mut merged = HashMap::new();
        for state in &roots {
            let scoped = state.is_scoped();
            let loaded = load_sort_rules(&state.canon_root);
            for (folder_key, rule) in loaded.rules {
                let key = if scoped {
                    format_scoped_rel_path(&state.root_id, &folder_key)
                } else {
                    folder_key
                };
                merged.insert(key, rule);
            }
        }
        Ok(WorkspaceSortRules { rules: merged })
    }

    pub fn set_sort_rule(
        &self,
        folder_rel_path: &str,
        rule: SortRuleKind,
    ) -> Result<WorkspaceSortRules, AppError> {
        let (state, inner_folder, _scoped) = self.resolve_root_and_inner(folder_rel_path)?;
        if !inner_folder.trim().is_empty() {
            let _ = resolve_contained_path(&state.canon_root, &inner_folder)?;
        }
        persist_sort_rule(&state.canon_root, &inner_folder, rule)?;
        self.get_sort_rules()
    }

    pub fn read_sheets_batch(&self, rel_paths: &[String]) -> Result<Vec<BatchSheetItem>, AppError> {
        if self.active_root().is_none() {
            return Err(AppError::not_found("No active workspace opened"));
        }
        let mut results = Vec::with_capacity(rel_paths.len());
        for rel in rel_paths {
            match self.read_sheet(rel) {
                Ok(doc) => results.push(BatchSheetItem {
                    rel_path: rel.clone(),
                    document: Some(doc),
                    error: None,
                }),
                Err(err) => results.push(BatchSheetItem {
                    rel_path: rel.clone(),
                    document: None,
                    error: Some(err),
                }),
            }
        }
        Ok(results)
    }

    fn derive_split_base_name(markdown_after: &str, original_stem: &str) -> String {
        for line in markdown_after.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if trimmed.starts_with('#') {
                let heading = trimmed.trim_start_matches('#').trim();
                let sanitized: String = heading
                    .chars()
                    .filter(|c| {
                        !matches!(
                            c,
                            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\0'
                        ) && !c.is_control()
                    })
                    .collect();
                let clean = sanitized.trim().trim_end_matches('.').trim();
                if !clean.is_empty() && validate_single_segment_name(clean).is_ok() {
                    return clean.chars().take(64).collect();
                }
            }
            break;
        }
        format!("{original_stem} (parte 2)")
    }

    pub fn split_sheet_at_offset(
        &self,
        rel_path: &str,
        markdown_before: &str,
        markdown_after: &str,
        expected_hash: &str,
    ) -> Result<SplitSheetResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if markdown_before.trim().is_empty() || markdown_after.trim().is_empty() {
            return Err(AppError::invalid_path(
                "Cannot split sheet when either half is empty",
            ));
        }

        let source = resolve_contained_path(&state.canon_root, &inner_rel)?;
        let parent_dir = source
            .parent()
            .ok_or_else(|| AppError::invalid_path("Sheet has no parent directory"))?;
        let orig_file_name = source
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::invalid_path("Invalid sheet file name"))?
            .to_string();
        let orig_stem = source
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&orig_file_name)
            .to_string();
        let ext = source.extension().and_then(|s| s.to_str()).unwrap_or("md");

        let original_save = self.save_sheet(rel_path, markdown_before, expected_hash)?;

        let base_candidate = Self::derive_split_base_name(markdown_after, &orig_stem);
        let mut new_file_name = format!("{base_candidate}.{ext}");
        let mut new_path = parent_dir.join(&new_file_name);
        let mut suffix: u32 = 2;
        while new_path.exists() {
            new_file_name = format!("{base_candidate} ({suffix}).{ext}");
            new_path = parent_dir.join(&new_file_name);
            suffix = suffix.saturating_add(1);
        }

        let after_bytes = markdown_after.as_bytes();
        Self::write_bytes_atomic(parent_dir, &new_path, after_bytes)?;
        self.fingerprints
            .record_write(new_path.clone(), Some(after_bytes));

        let mut current_entries: Vec<String> = fs::read_dir(parent_dir)
            .map_err(|e| AppError::internal(format!("Failed reading parent dir: {e}")))?
            .filter_map(|entry| entry.ok())
            .filter_map(|entry| entry.file_name().to_str().map(ToOwned::to_owned))
            .filter(|name| !name.starts_with('.'))
            .collect();
        sort_entries_for_dir(parent_dir, &mut current_entries, |s| s.as_str());

        let order_bytes = insert_after_in_order_manifest(
            parent_dir,
            &current_entries,
            &orig_file_name,
            &new_file_name,
        )?;
        self.fingerprints
            .record_write(parent_dir.join(".order.json"), Some(&order_bytes));

        let inner_new_rel = to_rel_posix_path(&state.canon_root, &new_path)
            .ok_or_else(|| AppError::invalid_path("Split sheet escaped workspace root"))?;
        self.upsert_sheet_in_root(&state, &new_path);
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let new_sheet_rel = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_new_rel)
        } else {
            inner_new_rel
        };
        let new_sheet_document = self.read_sheet(&new_sheet_rel)?;

        Ok(SplitSheetResult {
            snapshot,
            original_save,
            new_sheet_document,
        })
    }

    pub fn update_sheet_meta(
        &self,
        rel_path: &str,
        patch: &SheetMetaPatch,
    ) -> Result<UpdateMetaResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        if inner_rel.trim().is_empty() {
            return Err(AppError::invalid_path("Sheet path cannot be empty"));
        }
        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }
        let meta = fs::symlink_metadata(&target)
            .map_err(|e| AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}")))?;
        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let disk_bytes = fs::read(&target).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read sheet '{rel_path}': {e}"))
            } else {
                AppError::internal(format!("Failed reading sheet '{rel_path}': {e}"))
            }
        })?;
        let raw_text = String::from_utf8_lossy(&disk_bytes);
        let updated_text = patch_yaml_frontmatter(&raw_text, patch)?;
        let updated_bytes = updated_text.as_bytes();
        let parent_dir = target
            .parent()
            .ok_or_else(|| AppError::invalid_path("Sheet has no parent directory"))?;

        if updated_bytes != disk_bytes {
            Self::write_bytes_atomic(parent_dir, &target, updated_bytes)?;
            self.fingerprints
                .record_write(target.clone(), Some(updated_bytes));
        }

        let new_hash = WriteFingerprintRegistry::hash_hex(updated_bytes);
        let summary_raw = self.upsert_sheet_in_root(&state, &target).ok_or_else(|| {
            AppError::not_found(format!("Updated sheet missing from index: '{rel_path}'"))
        })?;
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let summary = Self::scope_summary(&state.root_id, summary_raw, scoped);

        Ok(UpdateMetaResult {
            snapshot,
            summary,
            new_hash,
        })
    }

    pub fn get_daily_counts(&self) -> Result<DailyCountsPayload, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        Ok(get_daily_counts(&root))
    }

    pub fn get_sheet_notes(&self, rel_path: &str) -> Result<String, AppError> {
        let (state, inner_rel, _) = self.resolve_root_and_inner(rel_path)?;
        let _ = resolve_contained_path(&state.canon_root, &inner_rel)?;
        Ok(get_sheet_notes(&state.canon_root, &inner_rel))
    }

    pub fn save_sheet_notes(&self, rel_path: &str, notes: &str) -> Result<String, AppError> {
        let (state, inner_rel, _) = self.resolve_root_and_inner(rel_path)?;
        let _ = resolve_contained_path(&state.canon_root, &inner_rel)?;
        save_sheet_notes(&state.canon_root, &inner_rel, notes)
    }

    pub fn list_snapshots(&self, rel_path: &str) -> Result<Vec<SnapshotEntry>, AppError> {
        let (state, inner_rel, _) = self.resolve_root_and_inner(rel_path)?;
        let _ = resolve_contained_path(&state.canon_root, &inner_rel)?;
        Ok(list_snapshots(&state.canon_root, &inner_rel))
    }

    pub fn take_snapshot(
        &self,
        rel_path: &str,
        kind: SnapshotKind,
        label: Option<String>,
    ) -> Result<SnapshotEntry, AppError> {
        let (state, inner_rel, _) = self.resolve_root_and_inner(rel_path)?;
        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }
        let meta = fs::symlink_metadata(&target)
            .map_err(|e| AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}")))?;
        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }
        let bytes = fs::read(&target)
            .map_err(|e| AppError::internal(format!("Failed reading sheet '{rel_path}': {e}")))?;
        let raw_text = String::from_utf8_lossy(&bytes);
        take_snapshot(&state.canon_root, &inner_rel, &raw_text, kind, label)
    }

    pub fn diff_snapshot(
        &self,
        rel_path: &str,
        snapshot_id: &str,
    ) -> Result<SnapshotDiffResult, AppError> {
        let (state, inner_rel, _) = self.resolve_root_and_inner(rel_path)?;
        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }
        let meta = fs::symlink_metadata(&target)
            .map_err(|e| AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}")))?;
        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }
        let bytes = fs::read(&target)
            .map_err(|e| AppError::internal(format!("Failed reading sheet '{rel_path}': {e}")))?;
        let current_text = String::from_utf8_lossy(&bytes);
        compute_snapshot_diff(&state.canon_root, &inner_rel, snapshot_id, &current_text)
    }

    pub fn restore_snapshot(
        &self,
        rel_path: &str,
        snapshot_id: &str,
    ) -> Result<RestoreSnapshotResult, AppError> {
        let (state, inner_rel, scoped) = self.resolve_root_and_inner(rel_path)?;
        let target = resolve_contained_path(&state.canon_root, &inner_rel)?;
        if !target.exists() || !target.is_file() {
            return Err(AppError::not_found(format!(
                "Sheet not found: '{rel_path}'"
            )));
        }
        let meta = fs::symlink_metadata(&target)
            .map_err(|e| AppError::internal(format!("Cannot inspect sheet '{rel_path}': {e}")))?;
        if self.cloud_detector.is_cloud_placeholder(&target, &meta) {
            return Err(AppError::cloud_placeholder(format!(
                "Sheet '{rel_path}' is a cloud-only placeholder"
            )));
        }

        let current_bytes = fs::read(&target)
            .map_err(|e| AppError::internal(format!("Failed reading sheet '{rel_path}': {e}")))?;
        let current_text = String::from_utf8_lossy(&current_bytes);
        let restored_text = read_snapshot_text(&state.canon_root, &inner_rel, snapshot_id)?;

        // Safety backup before restoring
        let backup_snapshot = take_snapshot(
            &state.canon_root,
            &inner_rel,
            &current_text,
            SnapshotKind::PreRestore,
            Some("Pre-restore backup".to_string()),
        )?;

        let parent_dir = target
            .parent()
            .ok_or_else(|| AppError::invalid_path("Sheet has no parent directory"))?;
        Self::write_bytes_atomic(parent_dir, &target, restored_text.as_bytes())?;
        self.fingerprints
            .record_write(target.clone(), Some(restored_text.as_bytes()));

        self.upsert_sheet_in_root(&state, &target);
        let snapshot = self.build_snapshot_from_root(&state, scoped)?;
        let doc_rel = if scoped {
            format_scoped_rel_path(&state.root_id, &inner_rel)
        } else {
            inner_rel
        };
        let document = self.read_sheet(&doc_rel)?;

        Ok(RestoreSnapshotResult {
            snapshot,
            document,
            backup_snapshot,
        })
    }

    pub fn list_darlings(&self) -> Result<DarlingsPayload, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        Ok(list_darlings(&root))
    }

    pub fn stash_darling(
        &self,
        source_rel_path: &str,
        markdown: &str,
    ) -> Result<DarlingEntry, AppError> {
        let (state, inner_source, _) = self.resolve_root_and_inner(source_rel_path)?;
        if !inner_source.trim().is_empty() {
            let _ = resolve_contained_path(&state.canon_root, &inner_source)?;
        }
        stash_darling(&state.canon_root, &inner_source, markdown)
    }

    pub fn delete_darling(&self, id: &str) -> Result<DarlingsPayload, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        delete_darling(&root, id)
    }

    fn write_bytes_atomic(parent_dir: &Path, target: &Path, bytes: &[u8]) -> Result<(), AppError> {
        let mut tmp = NamedTempFile::new_in(parent_dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot create temp file: {e}"))
            } else {
                AppError::atomic_write_failed(format!("Cannot create temp file: {e}"))
            }
        })?;
        tmp.write_all(bytes).map_err(|e| {
            AppError::atomic_write_failed(format!("Failed writing temp sheet: {e}"))
        })?;
        tmp.as_file().sync_all().map_err(|e| {
            AppError::atomic_write_failed(format!("Failed syncing temp sheet: {e}"))
        })?;
        tmp.persist(target).map_err(|e| {
            if e.error.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!(
                    "Permission denied persisting sheet: {}",
                    e.error
                ))
            } else {
                AppError::atomic_write_failed(format!("Failed persisting sheet: {}", e.error))
            }
        })?;
        Ok(())
    }

    fn upsert_sheet_in_root(
        &self,
        state: &MountedRootState,
        target: &Path,
    ) -> Option<SheetSummary> {
        let rel_path = to_rel_posix_path(&state.canon_root, target)?;
        let folder_rel_path = rel_path
            .rsplit_once('/')
            .map(|(dir, _)| dir)
            .unwrap_or("")
            .to_string();
        let file_name = target.file_name().and_then(|n| n.to_str())?.to_string();
        let summary =
            self.build_sheet_summary(&state.canon_root, &folder_rel_path, &file_name, target)?;
        state
            .sheets_index
            .insert(summary.rel_path.clone(), summary.clone());
        Some(summary)
    }

    fn reload_direct_folder_entries_in_root(
        &self,
        state: &MountedRootState,
        folder_rel_path: &str,
    ) -> Result<(), AppError> {
        let dir = resolve_contained_path(&state.canon_root, folder_rel_path)?;
        if !dir.is_dir() {
            state.remove_prefix_from_index(folder_rel_path);
            return Ok(());
        }
        let read_dir = fs::read_dir(&dir).map_err(|e| {
            AppError::internal(format!("Failed reading directory '{}': {e}", dir.display()))
        })?;

        let mut seen = HashSet::new();
        for entry_res in read_dir {
            let Ok(entry) = entry_res else {
                continue;
            };
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_symlink() || !ft.is_file() {
                continue;
            }
            let path = entry.path();
            if is_markdown_file(&path) {
                if let Some(summary) = self.upsert_sheet_in_root(state, &path) {
                    seen.insert(summary.rel_path);
                }
            }
        }
        state
            .sheets_index
            .retain(|k, v| v.folder_rel_path != folder_rel_path || seen.contains(k));
        Ok(())
    }

    fn build_snapshot_from_root(
        &self,
        state: &MountedRootState,
        scoped: bool,
    ) -> Result<WorkspaceSnapshot, AppError> {
        let mut all_sheets = Vec::new();
        let tree = self.walk_indexed_directory_in_root(
            state,
            &state.canon_root,
            &state.root_name,
            &mut all_sheets,
        )?;

        Ok(Self::scope_snapshot(
            &state.root_id,
            WorkspaceSnapshot {
                root_path: state.root_path.clone(),
                root_name: state.root_name.clone(),
                tree,
                sheets: all_sheets,
            },
            scoped,
        ))
    }

    fn walk_indexed_directory_in_root(
        &self,
        state: &MountedRootState,
        dir: &Path,
        dir_name: &str,
        all_sheets: &mut Vec<SheetSummary>,
    ) -> Result<FolderNode, AppError> {
        let rel_path = to_rel_posix_path(&state.canon_root, dir).unwrap_or_default();
        let read_dir = fs::read_dir(dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!(
                    "Cannot read directory '{}': {e}",
                    dir.display()
                ))
            } else {
                AppError::internal(format!("Failed reading directory '{}': {e}", dir.display()))
            }
        })?;

        let mut subdirs: Vec<(String, PathBuf)> = Vec::new();
        let mut md_files: Vec<(String, PathBuf)> = Vec::new();

        for entry_res in read_dir {
            let Ok(entry) = entry_res else {
                continue;
            };
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_symlink() {
                continue;
            }
            let file_name = entry.file_name().to_string_lossy().into_owned();
            let path = entry.path();

            if ft.is_dir() {
                if !should_ignore_dir_name(&file_name) {
                    subdirs.push((file_name, path));
                }
            } else if ft.is_file() && is_markdown_file(&path) {
                md_files.push((file_name, path));
            }
        }

        sort_entries_for_dir(dir, &mut subdirs, |(name, _)| name.as_str());
        sort_entries_for_dir(dir, &mut md_files, |(name, _)| name.as_str());

        let sheet_count = md_files.len() as u32;
        for (_, file_path) in md_files {
            if let Some(sheet_rel) = to_rel_posix_path(&state.canon_root, &file_path) {
                if let Some(cached) = state.sheets_index.get(&sheet_rel) {
                    all_sheets.push(cached.value().clone());
                }
            }
        }

        let mut children = Vec::with_capacity(subdirs.len());
        let mut total_sheet_count = sheet_count;

        for (sub_name, sub_path) in subdirs {
            if let Ok(child_node) =
                self.walk_indexed_directory_in_root(state, &sub_path, &sub_name, all_sheets)
            {
                total_sheet_count = total_sheet_count.saturating_add(child_node.total_sheet_count);
                children.push(child_node);
            }
        }

        Ok(FolderNode {
            loaded: state.is_folder_loaded(&rel_path),
            rel_path,
            name: dir_name.to_string(),
            children,
            sheet_count,
            total_sheet_count,
        })
    }

    fn scan_root_light(&self, canon_root: &Path) -> Result<WorkspaceSnapshot, AppError> {
        let root_display = clean_display_path(canon_root);
        let root_name = canon_root
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|s| !s.is_empty())
            .map(ToOwned::to_owned)
            .unwrap_or_else(|| root_display.clone());

        let mut all_sheets = Vec::new();
        let tree =
            self.scan_directory_light(canon_root, canon_root, &root_name, &mut all_sheets)?;

        Ok(WorkspaceSnapshot {
            root_path: root_display,
            root_name,
            tree,
            sheets: all_sheets,
        })
    }

    fn scan_directory_light(
        &self,
        root: &Path,
        dir: &Path,
        dir_name: &str,
        root_sheets: &mut Vec<SheetSummary>,
    ) -> Result<FolderNode, AppError> {
        let rel_path = to_rel_posix_path(root, dir).unwrap_or_default();
        let is_root = rel_path.is_empty();
        let read_dir = fs::read_dir(dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!(
                    "Cannot read directory '{}': {e}",
                    dir.display()
                ))
            } else {
                AppError::internal(format!("Failed reading directory '{}': {e}", dir.display()))
            }
        })?;

        let mut subdirs: Vec<(String, PathBuf)> = Vec::new();
        let mut md_files: Vec<(String, PathBuf)> = Vec::new();

        for entry_res in read_dir {
            let Ok(entry) = entry_res else {
                continue;
            };
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            // Never follow symlinks blindly to avoid cycles or escaping root
            if ft.is_symlink() {
                continue;
            }
            let file_name = entry.file_name().to_string_lossy().into_owned();
            let path = entry.path();

            if ft.is_dir() {
                if !should_ignore_dir_name(&file_name) {
                    subdirs.push((file_name, path));
                }
            } else if ft.is_file() && is_markdown_file(&path) {
                md_files.push((file_name, path));
            }
        }

        sort_entries_for_dir(dir, &mut subdirs, |(name, _)| name.as_str());
        let sheet_count = md_files.len() as u32;

        // Parse .md bodies ONLY for the workspace root on initial open;
        // nested child folders keep counts light until load_folder() is invoked.
        if is_root && !md_files.is_empty() {
            sort_entries_for_dir(dir, &mut md_files, |(name, _)| name.as_str());
            for (file_name, file_path) in md_files {
                if let Some(summary) =
                    self.build_sheet_summary(root, &rel_path, &file_name, &file_path)
                {
                    root_sheets.push(summary);
                }
            }
        }

        let mut children = Vec::with_capacity(subdirs.len());
        let mut total_sheet_count = sheet_count;

        for (sub_name, sub_path) in subdirs {
            if let Ok(child_node) =
                self.scan_directory_light(root, &sub_path, &sub_name, root_sheets)
            {
                total_sheet_count = total_sheet_count.saturating_add(child_node.total_sheet_count);
                children.push(child_node);
            }
        }

        Ok(FolderNode {
            rel_path,
            name: dir_name.to_string(),
            children,
            sheet_count,
            total_sheet_count,
            loaded: is_root,
        })
    }

    fn build_sheet_summary(
        &self,
        root: &Path,
        folder_rel_path: &str,
        file_name: &str,
        file_path: &Path,
    ) -> Option<SheetSummary> {
        let rel_path = to_rel_posix_path(root, file_path)?;
        let stem = file_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(file_name);

        let meta = fs::symlink_metadata(file_path).ok()?;
        let modified_ms = modified_ms_from_meta(&meta);

        if self.cloud_detector.is_cloud_placeholder(file_path, &meta) {
            return Some(SheetSummary {
                rel_path,
                folder_rel_path: folder_rel_path.to_string(),
                file_name: file_name.to_string(),
                title: stem.to_string(),
                excerpt: String::new(),
                word_count: 0,
                char_count: 0,
                modified_ms,
                metadata: SheetMetadata::default(),
                frontmatter_malformed: false,
                is_cloud_placeholder: true,
            });
        }

        let raw_bytes = fs::read(file_path).ok()?;
        let raw_text = String::from_utf8_lossy(&raw_bytes);
        let parsed = parse_markdown_document(&raw_text, stem);

        Some(SheetSummary {
            rel_path,
            folder_rel_path: folder_rel_path.to_string(),
            file_name: file_name.to_string(),
            title: parsed.title,
            excerpt: parsed.excerpt,
            word_count: parsed.word_count,
            char_count: parsed.char_count,
            modified_ms,
            metadata: parsed.metadata,
            frontmatter_malformed: parsed.frontmatter_malformed,
            is_cloud_placeholder: false,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn workspace_open_scans_nested_tree_without_modifying_any_file() {
        let dir = tempdir().expect("tempdir");
        let act1 = dir.path().join("Acto 1");
        let scene_dir = act1.join("Escenas");
        fs::create_dir_all(&scene_dir).expect("create nested dirs");

        let plain_file = scene_dir.join("escena-1.md");
        let raw_content = "# Llegada\n\nSin cabecera YAML.\n";
        fs::write(&plain_file, raw_content).expect("seed plain md");
        let before_mtime = fs::metadata(&plain_file)
            .expect("meta before")
            .modified()
            .expect("mtime before");

        let service = WorkspaceService::default();
        let snap = service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        // Assertion 1: Full nested tree counted lightly on open; child folders load on demand
        assert_eq!(snap.tree.children.len(), 1);
        assert_eq!(snap.tree.children[0].name, "Acto 1");
        assert_eq!(snap.tree.children[0].total_sheet_count, 1);
        assert!(!snap.tree.children[0].loaded);
        assert_eq!(snap.tree.children[0].children[0].name, "Escenas");
        assert!(!snap.tree.children[0].children[0].loaded);
        assert!(snap.sheets.is_empty());

        let loaded = service
            .load_folder("Acto 1/Escenas", false)
            .expect("load_folder must load nested child");
        assert_eq!(loaded.sheets.len(), 1);
        assert_eq!(loaded.sheets[0].rel_path, "Acto 1/Escenas/escena-1.md");
        assert_eq!(loaded.sheets[0].title, "Llegada");
        assert!(loaded.tree.children[0].children[0].loaded);

        // Assertion 2: Zero writes, zero hidden files created, original bytes & mtime untouched
        assert!(!dir.path().join(".order.json").exists());
        assert!(!act1.join(".order.json").exists());
        assert_eq!(
            fs::read(&plain_file).expect("read after"),
            raw_content.as_bytes()
        );
        assert_eq!(
            fs::metadata(&plain_file)
                .expect("meta after")
                .modified()
                .expect("mtime after"),
            before_mtime
        );

        // Assertion 3: tauri-specta exports workspaceOpen in bindings.ts
        let bindings_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../src/ipc/bindings.ts");
        crate::export_ts_bindings(&bindings_path).expect("specta export must succeed");
        let generated = fs::read_to_string(&bindings_path).expect("read bindings.ts");
        assert!(
            generated.contains("workspaceOpen"),
            "bindings.ts must expose workspaceOpen"
        );
    }

    #[test]
    fn workspace_open_indexes_200_nested_markdown_files_under_300ms() {
        use std::time::Instant;

        let dir = tempdir().expect("tempdir");
        for folder_idx in 0..40 {
            let group = format!("Parte-{:02}", folder_idx / 10 + 1);
            let sub = format!("Capitulo-{:02}", folder_idx + 1);
            let folder_path = dir.path().join(group).join(sub);
            fs::create_dir_all(&folder_path).expect("create nested dir");
            for sheet_idx in 0..5 {
                let file_path = folder_path.join(format!("escena-{}.md", sheet_idx + 1));
                let body = format!(
                    "---\ngoal: 1000\nkeywords:\n  - cap-{folder_idx}\n---\n\n# Escena {folder_idx}-{sheet_idx}\n\nEl viento cruza la estación mientras el tren espera en silencio bajo la lluvia invernal.\n"
                );
                fs::write(&file_path, body).expect("write md fixture");
            }
        }

        let service = WorkspaceService::default();
        let started_open = Instant::now();
        let snap = service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed for 200 files");
        let elapsed_open = started_open.elapsed();

        assert_eq!(snap.tree.total_sheet_count, 200);
        assert!(snap.sheets.is_empty());
        assert!(elapsed_open.as_millis() < 150);

        let started_load = Instant::now();
        let full = service
            .load_folder("", true)
            .expect("load_folder recursive must index all 200 nested files");
        let elapsed = started_load.elapsed();

        assert_eq!(full.sheets.len(), 200);
        assert_eq!(service.indexed_sheet_count(), 200);
        assert_eq!(full.tree.total_sheet_count, 200);
        assert!(
            elapsed.as_millis() < 300,
            "200-file index took {}ms (budget < 300ms)",
            elapsed.as_millis()
        );
    }

    #[test]
    fn fs_create_folder_validates_path_and_registers_fingerprint() {
        let dir = tempdir().expect("tempdir");
        let service = WorkspaceService::default();
        service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        // Assertion 1: Valid folder created on disk and reflected in snapshot
        let snap = service
            .create_folder("", "Acto 2")
            .expect("create_folder must succeed");
        let created_path = dir.path().join("Acto 2");
        assert!(created_path.is_dir());
        assert!(snap.tree.children.iter().any(|c| c.name == "Acto 2"));
        assert!(
            service.fingerprints().is_self_echo(&created_path, None),
            "WriteFingerprintRegistry must register created folder"
        );

        // Assertion 2: Traversal name rejected with SECURITY_INVALID_PATH
        let traversal = service
            .create_folder("", "../escape")
            .expect_err("traversal must fail");
        assert_eq!(traversal.code, "SECURITY_INVALID_PATH");

        // Assertion 3: Existing folder rejected with IO_ALREADY_EXISTS
        let duplicate = service
            .create_folder("", "Acto 2")
            .expect_err("duplicate must fail");
        assert_eq!(duplicate.code, "IO_ALREADY_EXISTS");
    }

    #[test]
    fn fs_create_sheet_writes_atomically_validates_path_and_suppresses_echo() {
        let dir = tempdir().expect("tempdir");
        let service = WorkspaceService::default();
        service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        // Assertion 1: Atomic creation of "Escena 1.md" indexed exactly once
        let res = service
            .create_sheet("", "Escena 1")
            .expect("create_sheet must succeed");
        assert_eq!(res.created_rel_path, "Escena 1.md");
        assert_eq!(res.snapshot.sheets.len(), 1);
        let created_abs = dir.path().join("Escena 1.md");
        assert!(created_abs.is_file());

        // Assertion 2: Rejects traversal / illegal separators
        let bad = service
            .create_sheet("", "../hack.md")
            .expect_err("traversal must fail");
        assert_eq!(bad.code, "SECURITY_INVALID_PATH");

        // Assertion 3: WriteFingerprintRegistry suppresses self-echo with exact sha256
        let written_bytes = fs::read(&created_abs).expect("read created sheet");
        assert!(
            service
                .fingerprints()
                .is_self_echo(&created_abs, Some(&written_bytes)),
            "must suppress self-echo for freshly written sheet bytes"
        );
    }

    #[test]
    fn fs_rename_item_renames_safely_and_rejects_collisions_or_traversal() {
        let dir = tempdir().expect("tempdir");
        fs::write(dir.path().join("borrador.md"), "# Borrador\n\nTexto.").expect("seed 1");
        fs::write(dir.path().join("existente.md"), "# Existente\n\nOtro.").expect("seed 2");

        let service = WorkspaceService::default();
        service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        // Assertion 1: Valid rename updates disk and index
        let renamed = service
            .rename_item("borrador.md", "capitulo-1.md")
            .expect("rename_item must succeed");
        assert_eq!(renamed.new_rel_path, "capitulo-1.md");
        assert!(dir.path().join("capitulo-1.md").is_file());
        assert!(!dir.path().join("borrador.md").exists());
        assert!(renamed
            .snapshot
            .sheets
            .iter()
            .any(|s| s.rel_path == "capitulo-1.md"));

        // Assertion 2: Collision rejected with IO_ALREADY_EXISTS preserving both files
        let collision = service
            .rename_item("capitulo-1.md", "existente.md")
            .expect_err("collision must fail");
        assert_eq!(collision.code, "IO_ALREADY_EXISTS");
        assert!(dir.path().join("capitulo-1.md").is_file());
        assert!(dir.path().join("existente.md").is_file());

        // Assertion 3: Traversal rejected with SECURITY_INVALID_PATH
        let traversal = service
            .rename_item("capitulo-1.md", "../fuera.md")
            .expect_err("traversal must fail");
        assert_eq!(traversal.code, "SECURITY_INVALID_PATH");
    }

    #[test]
    fn fs_trash_item_moves_to_trash_and_preserves_file_on_trash_failure() {
        use std::sync::Mutex;

        struct MockTrashProvider {
            should_fail: bool,
            trashed: Mutex<Vec<PathBuf>>,
        }

        impl TrashProvider for MockTrashProvider {
            fn move_to_trash(&self, path: &Path) -> Result<(), String> {
                if self.should_fail {
                    return Err("simulated OS trash failure".to_string());
                }
                if let Ok(mut guard) = self.trashed.lock() {
                    guard.push(path.to_path_buf());
                }
                // Simulate moving out of workspace without permanent delete in test
                if path.is_dir() {
                    fs::remove_dir_all(path).map_err(|e| e.to_string())
                } else {
                    fs::remove_file(path).map_err(|e| e.to_string())
                }
            }
        }

        let dir = tempdir().expect("tempdir");
        let keep_file = dir.path().join("protegida.md");
        let trash_file = dir.path().join("descartada.md");
        fs::write(
            &keep_file,
            "# Protegida\n\nNo borrar jamás si falla papelera.",
        )
        .expect("seed 1");
        fs::write(&trash_file, "# Descartada\n\nA papelera.").expect("seed 2");

        // Case A: Successful trash via provider
        let ok_provider = Arc::new(MockTrashProvider {
            should_fail: false,
            trashed: Mutex::new(Vec::new()),
        });
        let service_ok =
            WorkspaceService::with_providers(Arc::new(OsCloudDetector), ok_provider.clone());
        service_ok
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        let snap = service_ok
            .trash_item("descartada.md")
            .expect("trash_item must succeed");
        assert_eq!(snap.sheets.len(), 1);
        assert_eq!(snap.sheets[0].rel_path, "protegida.md");
        assert_eq!(ok_provider.trashed.lock().expect("lock").len(), 1);

        // Case B: Failing trash provider returns IO_TRASH_FAILED and preserves file intact
        let fail_provider = Arc::new(MockTrashProvider {
            should_fail: true,
            trashed: Mutex::new(Vec::new()),
        });
        let service_fail =
            WorkspaceService::with_providers(Arc::new(OsCloudDetector), fail_provider);
        service_fail
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        let err = service_fail
            .trash_item("protegida.md")
            .expect_err("failing trash must return IO_TRASH_FAILED");
        assert_eq!(err.code, "IO_TRASH_FAILED");
        assert!(keep_file.is_file(), "file must remain intact on disk");
    }

    #[test]
    fn sheet_read_preview_returns_clean_body_and_detects_cloud_placeholder() {
        use crate::services::cloud_guard::CloudDetector;

        struct NameBasedCloudDetector;
        impl CloudDetector for NameBasedCloudDetector {
            fn is_cloud_placeholder(&self, path: &Path, _metadata: &fs::Metadata) -> bool {
                path.file_name()
                    .and_then(|n| n.to_str())
                    .map(|n| n.contains("nube"))
                    .unwrap_or(false)
            }
        }

        let dir = tempdir().expect("tempdir");
        fs::write(
            dir.path().join("escena.md"),
            "---\ngoal: 500\nkeywords:\n  - clave\n---\n\n# Título Limpio\n\nCuerpo Markdown puro.\n",
        )
        .expect("seed local");
        fs::write(dir.path().join("nube.md"), "# Remota\n").expect("seed cloud");

        let service = WorkspaceService::new(Arc::new(NameBasedCloudDetector));
        service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        // Assertion 1: Returns clean body separated from YAML + parsed metadata
        let preview = service
            .read_sheet_preview("escena.md")
            .expect("read_sheet_preview must succeed");
        assert_eq!(preview.summary.title, "Título Limpio");
        assert_eq!(preview.summary.metadata.goal, Some(500));
        assert!(!preview.body_markdown.contains("goal: 500"));
        assert!(preview.body_markdown.contains("Cuerpo Markdown puro."));

        // Assertion 2: Returns SYNC_CLOUD_PLACEHOLDER without blocking
        let cloud_err = service
            .read_sheet_preview("nube.md")
            .expect_err("cloud placeholder must return SYNC_CLOUD_PLACEHOLDER");
        assert_eq!(cloud_err.code, "SYNC_CLOUD_PLACEHOLDER");

        // Assertion 3: Rejects traversal with SECURITY_INVALID_PATH
        let bad_err = service
            .read_sheet_preview("../secreto.md")
            .expect_err("traversal must fail");
        assert_eq!(bad_err.code, "SECURITY_INVALID_PATH");
    }

    #[test]
    fn sheet_read_isolates_yaml_and_returns_disk_hash() {
        let dir = tempdir().expect("tempdir");
        let with_yaml =
            "---\ngoal: 1200\ncustom_tag: preserved\n---\n\n# Capítulo Uno\n\nCuerpo limpio.\n";
        let plain = "# Hoja Plana\n\nSin cabecera YAML.\n";
        let malformed = "---\ngoal: [broken\n  bad: : yaml\n---\n\n# Malformada\n\nSolo lectura.\n";

        fs::write(dir.path().join("con-yaml.md"), with_yaml).expect("seed yaml");
        fs::write(dir.path().join("plana.md"), plain).expect("seed plain");
        fs::write(dir.path().join("rota.md"), malformed).expect("seed malformed");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");

        let doc_yaml = service.read_sheet("con-yaml.md").expect("read yaml sheet");
        assert!(!doc_yaml.read_only);
        assert!(!doc_yaml.body_markdown.contains("custom_tag"));
        assert_eq!(doc_yaml.body_markdown, "# Capítulo Uno\n\nCuerpo limpio.\n");
        assert_eq!(
            doc_yaml.disk_hash,
            WriteFingerprintRegistry::hash_hex(with_yaml.as_bytes())
        );
        assert_eq!(doc_yaml.disk_hash.len(), 64);

        let doc_plain = service.read_sheet("plana.md").expect("read plain sheet");
        assert!(!doc_plain.read_only);
        assert_eq!(doc_plain.body_markdown, plain);
        assert_eq!(
            doc_plain.disk_hash,
            WriteFingerprintRegistry::hash_hex(plain.as_bytes())
        );

        let doc_malformed = service.read_sheet("rota.md").expect("read malformed sheet");
        assert!(doc_malformed.summary.frontmatter_malformed);
        assert!(doc_malformed.read_only);
        assert_eq!(
            fs::read(dir.path().join("rota.md")).expect("re-read malformed"),
            malformed.as_bytes()
        );
    }

    #[test]
    fn sheet_save_rejects_malformed_frontmatter() {
        let dir = tempdir().expect("tempdir");
        let malformed = "---\ngoal: [broken\n  bad: : yaml\n---\n\n# Malformada\n\nIntacta.\n";
        let path = dir.path().join("rota.md");
        fs::write(&path, malformed).expect("seed malformed");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");
        let doc = service.read_sheet("rota.md").expect("read malformed");

        let err = service
            .save_sheet("rota.md", "# Intentando sobreescribir\n", &doc.disk_hash)
            .expect_err("malformed frontmatter must reject save");
        assert_eq!(err.code, "METADATA_YAML_INVALID");
        assert_eq!(
            fs::read(&path).expect("re-read malformed"),
            malformed.as_bytes(),
            "malformed file must remain byte-for-byte untouched"
        );
    }

    #[test]
    fn sheet_save_preserves_unknown_yaml_and_suppresses_echo() {
        use crate::models::workspace::SheetSaveOutcome;

        let dir = tempdir().expect("tempdir");
        let original = "---\nid: sheet-01\ncustom_field: 42\n# comentario yaml\ngoal: 1000\n---\n\n# Escena\n\nTexto inicial.\n";
        let path = dir.path().join("escena.md");
        fs::write(&path, original).expect("seed yaml sheet");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");
        let doc = service.read_sheet("escena.md").expect("read sheet");

        let result = service
            .save_sheet(
                "escena.md",
                "# Escena\n\nTexto editado por el autor.\n",
                &doc.disk_hash,
            )
            .expect("save must succeed");

        assert_eq!(result.outcome, SheetSaveOutcome::Saved);
        assert!(result.conflict_rel_path.is_none());
        assert_ne!(result.new_hash, doc.disk_hash);
        assert_eq!(result.summary.word_count, 6);

        let written = fs::read_to_string(&path).expect("read saved file");
        assert!(written.contains("custom_field: 42"));
        assert!(written.contains("# comentario yaml"));
        assert!(written.ends_with("# Escena\n\nTexto editado por el autor.\n"));
        assert!(
            service
                .fingerprints()
                .is_self_echo(&path, Some(written.as_bytes())),
            "self-write fingerprint must suppress watcher echo"
        );
    }

    #[test]
    fn sheet_save_resolves_concurrent_conflict_with_sibling_file() {
        use crate::models::workspace::SheetSaveOutcome;

        let dir = tempdir().expect("tempdir");
        let original = "---\ngoal: 500\n---\n\n# Capítulo\n\nVersión base.\n";
        let path = dir.path().join("capitulo.md");
        fs::write(&path, original).expect("seed base");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");
        let doc = service.read_sheet("capitulo.md").expect("read base");

        // External device modifies the file on disk while author edits locally
        let external = "---\ngoal: 500\n---\n\n# Capítulo\n\nVersión escrita en otro equipo.\n";
        fs::write(&path, external).expect("simulate external edit");

        let result = service
            .save_sheet(
                "capitulo.md",
                "# Capítulo\n\nVersión local del autor.\n",
                &doc.disk_hash,
            )
            .expect("conflict save must succeed non-destructively");

        assert_eq!(result.outcome, SheetSaveOutcome::ConflictResolved);
        let conflict_rel = result
            .conflict_rel_path
            .as_deref()
            .expect("conflict sibling path must be returned");
        assert!(conflict_rel.starts_with("capitulo (conflicto "));
        assert!(conflict_rel.ends_with(".md"));

        let local_saved = fs::read_to_string(&path).expect("read local file");
        assert!(local_saved.contains("Versión local del autor."));
        assert!(local_saved.contains("goal: 500"));

        let conflict_disk =
            fs::read_to_string(dir.path().join(conflict_rel)).expect("read conflict sibling");
        assert_eq!(conflict_disk, external);
    }

    #[test]
    fn folder_set_order_persists_atomically_and_reorders_subfolders() {
        let dir = tempdir().expect("tempdir");
        fs::create_dir(dir.path().join("Acto-1")).expect("mkdir Acto-1");
        fs::create_dir(dir.path().join("Acto-2")).expect("mkdir Acto-2");
        fs::write(dir.path().join("cap-1.md"), "# Cap 1\n").expect("seed 1");
        fs::write(dir.path().join("cap-2.md"), "# Cap 2\n").expect("seed 2");
        fs::write(dir.path().join("cap-3.md"), "# Cap 3\n").expect("seed 3");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");

        let snap = service
            .set_folder_order(
                "",
                vec![
                    "Acto-2".to_string(),
                    "Acto-1".to_string(),
                    "cap-3.md".to_string(),
                    "cap-1.md".to_string(),
                    "cap-2.md".to_string(),
                ],
            )
            .expect("set_folder_order must succeed");

        let child_names: Vec<&str> = snap.tree.children.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(child_names, vec!["Acto-2", "Acto-1"]);

        let sheet_names: Vec<&str> = snap.sheets.iter().map(|s| s.file_name.as_str()).collect();
        assert_eq!(sheet_names, vec!["cap-3.md", "cap-1.md", "cap-2.md"]);

        assert!(dir.path().join(".order.json").exists());
        assert!(service
            .set_folder_order("", vec!["../escape.md".to_string()])
            .is_err());
    }

    #[test]
    fn move_sheet_renames_on_collision_and_updates_order_manifests() {
        let dir = tempdir().expect("tempdir");
        fs::create_dir(dir.path().join("Acto-1")).expect("mkdir Acto-1");
        fs::create_dir(dir.path().join("Acto-2")).expect("mkdir Acto-2");
        fs::write(dir.path().join("Acto-1/escena.md"), "# Escena A\n").expect("seed A");
        fs::write(dir.path().join("Acto-2/escena.md"), "# Escena B\n").expect("seed B");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open workspace");

        let moved = service
            .move_sheet("Acto-1/escena.md", "Acto-2")
            .expect("move_sheet must succeed");

        assert!(moved.renamed_on_collision);
        assert_eq!(moved.new_rel_path, "Acto-2/escena (2).md");
        assert!(!dir.path().join("Acto-1/escena.md").exists());
        assert_eq!(
            fs::read_to_string(dir.path().join("Acto-2/escena.md")).expect("read B"),
            "# Escena B\n"
        );
        assert_eq!(
            fs::read_to_string(dir.path().join("Acto-2/escena (2).md")).expect("read A"),
            "# Escena A\n"
        );
    }

    #[test]
    fn filter_engine_and_persisted_rules_work_under_10ms_on_500_sheets() {
        use crate::models::workspace::{
            GoalFilterState, KeywordMatchMode, SavedSmartFilter, SmartFilterQuery, SortRuleKind,
        };
        use std::time::Instant;

        let dir = tempdir().expect("tempdir");
        for i in 0..500 {
            let tag = if i % 5 == 0 { "revision" } else { "borrador" };
            let extra = if i % 10 == 0 { ", urgente" } else { "" };
            let goal = if i % 2 == 0 { 10 } else { 500 };
            let content = format!(
                "---\nkeywords: [{tag}{extra}]\nstatus: {tag}\ngoal: {goal}\n---\n\n# Escena {i}\n\nUno dos tres cuatro cinco seis siete ocho nueve diez once doce.\n"
            );
            fs::write(dir.path().join(format!("s-{i:03}.md")), content).expect("seed 500");
        }

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open 500");

        let start = Instant::now();
        let matched = service
            .query_smart_filter(&SmartFilterQuery {
                keywords: vec!["revision".to_string(), "urgente".to_string()],
                keyword_mode: KeywordMatchMode::All,
                text: Some("escena".to_string()),
                status: Some("revision".to_string()),
                goal_state: GoalFilterState::Met,
                modified_within_days: Some(7),
            })
            .expect("query filter");
        let elapsed_ms = start.elapsed().as_millis();
        assert_eq!(matched.len(), 50);
        assert!(
            elapsed_ms < 10,
            "FilterEngine on 500 sheets took {elapsed_ms}ms (budget < 10ms)"
        );

        let saved = service
            .save_all_filters(vec![SavedSmartFilter {
                id: "f-1".to_string(),
                name: "Urgentes".to_string(),
                query: SmartFilterQuery::default(),
            }])
            .expect("save filters");
        assert_eq!(saved.filters.len(), 1);
        assert!(!saved.recovered_from_corruption);

        // Corrupt filters.json and verify graceful recovery
        fs::write(dir.path().join(".clio/filters.json"), "{ invalid json").expect("corrupt");
        let recovered = service.list_saved_filters().expect("recover filters");
        assert!(recovered.filters.is_empty());
        assert!(recovered.recovered_from_corruption);

        // Sort rules per folder
        let rules = service
            .set_sort_rule("Notas", SortRuleKind::ModifiedDesc)
            .expect("set sort rule");
        assert_eq!(rules.rules.get("Notas"), Some(&SortRuleKind::ModifiedDesc));
        let reloaded_rules = service.get_sort_rules().expect("get sort rules");
        assert_eq!(
            reloaded_rules.rules.get("Notas"),
            Some(&SortRuleKind::ModifiedDesc)
        );
    }

    #[test]
    fn sheets_read_batch_isolates_cloud_placeholder_and_split_inserts_in_order() {
        struct LocalCloudDetector {
            placeholder_name: String,
        }
        impl CloudDetector for LocalCloudDetector {
            fn is_cloud_placeholder(&self, path: &Path, _metadata: &fs::Metadata) -> bool {
                path.file_name().and_then(|n| n.to_str()) == Some(self.placeholder_name.as_str())
            }
        }

        let dir = tempdir().expect("tempdir");
        fs::write(
            dir.path().join("cap-1.md"),
            "---\nkeywords: [acto1]\n---\n\n# Cap 1\n\nPrimera mitad.\n",
        )
        .expect("seed cap-1");
        fs::write(dir.path().join("nube.md"), "# Nube\n").expect("seed nube");
        fs::write(dir.path().join("cap-2.md"), "# Cap 2\n\nFinal.\n").expect("seed cap-2");

        let service = WorkspaceService::new(Arc::new(LocalCloudDetector {
            placeholder_name: "nube.md".to_string(),
        }));
        service.open_workspace(dir.path()).expect("open");

        let batch = service
            .read_sheets_batch(&[
                "cap-1.md".to_string(),
                "nube.md".to_string(),
                "cap-2.md".to_string(),
            ])
            .expect("batch read must not fail whole batch");
        assert_eq!(batch.len(), 3);
        assert!(batch[0].document.is_some());
        assert!(batch[1].document.is_none());
        assert_eq!(
            batch[1].error.as_ref().map(|e| e.code.as_str()),
            Some("SYNC_CLOUD_PLACEHOLDER")
        );
        assert!(batch[2].document.is_some());

        let doc1 = batch[0].document.as_ref().expect("doc1");
        let split = service
            .split_sheet_at_offset(
                "cap-1.md",
                "# Cap 1\n\nPrimera mitad.\n",
                "## Escena Nocturna\n\nSegunda mitad.\n",
                &doc1.disk_hash,
            )
            .expect("split must succeed");

        assert_eq!(
            split.new_sheet_document.summary.file_name,
            "Escena Nocturna.md"
        );
        let ordered_names: Vec<&str> = split
            .snapshot
            .sheets
            .iter()
            .map(|s| s.file_name.as_str())
            .collect();
        let pos_orig = ordered_names
            .iter()
            .position(|n| *n == "cap-1.md")
            .expect("cap-1");
        let pos_new = ordered_names
            .iter()
            .position(|n| *n == "Escena Nocturna.md")
            .expect("Escena Nocturna");
        assert_eq!(pos_new, pos_orig + 1);
    }

    #[test]
    fn stage4_meta_stats_notes_snapshots_and_darlings_end_to_end() {
        use crate::models::workspace::{DiffSegmentKind, SheetMetaPatch, SnapshotKind};
        use crate::services::snapshot_service::take_snapshot_at;
        use chrono::{Duration, Utc};

        let dir = tempdir().expect("tempdir");
        let seed = "---\ncustom_author_id: 99\nkeywords: [inicial]\n---\n\n# Capítulo 1\n\nTexto base intacto.\n";
        fs::write(dir.path().join("cap-1.md"), seed).expect("seed");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open");

        // Opening must NOT inflate daily counts
        let initial_counts = service.get_daily_counts().expect("counts");
        assert_eq!(initial_counts.today_words, 0);

        // T-401: update_sheet_meta preserves body & unknown YAML fields
        let meta_res = service
            .update_sheet_meta(
                "cap-1.md",
                &SheetMetaPatch {
                    goal: Some(1500),
                    keywords: Some(vec!["climax".to_string(), "revision".to_string()]),
                    synopsis: Some("Sinopsis de prueba".to_string()),
                    status: Some("revision".to_string()),
                    ..Default::default()
                },
            )
            .expect("update meta");
        assert_eq!(meta_res.summary.metadata.goal, Some(1500));
        assert_eq!(
            meta_res.summary.metadata.status.as_deref(),
            Some("revision")
        );
        let disk_after_meta =
            fs::read_to_string(dir.path().join("cap-1.md")).expect("read after meta");
        assert!(disk_after_meta.contains("custom_author_id: 99"));
        assert!(disk_after_meta.contains("Texto base intacto."));

        // T-402 & T-404: save_sheet records net word delta & automatic daily snapshot
        let doc = service.read_sheet("cap-1.md").expect("read");
        service
            .save_sheet(
                "cap-1.md",
                "# Capítulo 1\n\nTexto base intacto con cinco palabras nuevas.\n",
                &doc.disk_hash,
            )
            .expect("save");
        let after_counts = service.get_daily_counts().expect("counts after save");
        assert_eq!(after_counts.today_words, 4);
        let snaps = service.list_snapshots("cap-1.md").expect("list snaps");
        assert_eq!(snaps.len(), 1);
        assert_eq!(snaps[0].kind, SnapshotKind::Daily);

        // T-404: manual snapshot, 30-day thinning preserves manual, diff & pre-restore backup
        let old_date = Utc::now() - Duration::days(45);
        take_snapshot_at(
            dir.path(),
            "cap-1.md",
            "old daily",
            SnapshotKind::Daily,
            None,
            old_date,
        )
        .expect("old daily");
        let manual = service
            .take_snapshot("cap-1.md", SnapshotKind::Manual, Some("Hito 1".to_string()))
            .expect("manual snap");
        let snaps_after = service.list_snapshots("cap-1.md").expect("snaps after");
        assert!(snaps_after.iter().any(|s| s.id == manual.id));
        assert!(
            snaps_after
                .iter()
                .filter(|s| s.kind == SnapshotKind::Daily)
                .count()
                <= 1,
            "Daily snapshot older than 30 days must be thinned"
        );

        let diff = service
            .diff_snapshot("cap-1.md", &snaps[0].id)
            .expect("diff");
        assert!(diff
            .segments
            .iter()
            .any(|seg| seg.kind == DiffSegmentKind::Insert));

        let restored = service
            .restore_snapshot("cap-1.md", &snaps[0].id)
            .expect("restore");
        assert_eq!(restored.backup_snapshot.kind, SnapshotKind::PreRestore);
        assert!(restored
            .document
            .body_markdown
            .contains("Texto base intacto."));
        assert!(!restored
            .document
            .body_markdown
            .contains("cinco palabras nuevas"));

        // T-403: coupled sheet notes
        service
            .save_sheet_notes("cap-1.md", "Revisar ritmo del cierre.")
            .expect("save notes");
        assert_eq!(
            service.get_sheet_notes("cap-1.md").expect("get notes"),
            "Revisar ritmo del cierre."
        );

        // T-405: darlings stash, list, delete & corrupt recovery
        let stashed = service
            .stash_darling("cap-1.md", "Frase brillante rescatada.")
            .expect("stash darling");
        let listed = service.list_darlings().expect("list darlings");
        assert_eq!(listed.entries.len(), 1);
        assert_eq!(listed.entries[0].id, stashed.id);
        let after_del = service.delete_darling(&stashed.id).expect("delete darling");
        assert!(after_del.entries.is_empty());

        fs::write(dir.path().join(".clio/darlings.json"), "{ broken").expect("corrupt darlings");
        let recovered = service.list_darlings().expect("recover darlings");
        assert!(recovered.recovered_from_corruption);
        assert!(recovered.entries.is_empty());
    }

    #[test]
    fn workspace_service_mutations_update_index_incrementally_without_rescanning_siblings() {
        let dir = tempdir().expect("tempdir");
        let sibling_dir = dir.path().join("Hermanos");
        fs::create_dir(&sibling_dir).expect("mkdir");
        fs::write(dir.path().join("activa.md"), "# Activa\n\nBase.\n").expect("activa");
        fs::write(
            sibling_dir.join("hermana.md"),
            "# Título Original\n\nCuerpo.\n",
        )
        .expect("hermana");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open");
        let initial = service
            .load_folder("Hermanos", false)
            .expect("load Hermanos");
        let sibling_initial_title = initial
            .sheets
            .iter()
            .find(|s| s.rel_path == "Hermanos/hermana.md")
            .map(|s| s.title.clone());
        let doc = service.read_sheet("activa.md").expect("read activa");

        // Tamper sibling file externally without watcher/refresh: an incremental save of activa.md
        // must NOT re-scan and re-read sibling .md files.
        fs::write(
            sibling_dir.join("hermana.md"),
            "# Título Cambiado Fuera\n\nModificado externamente.\n",
        )
        .expect("external sibling tamper");

        let saved = service
            .save_sheet(
                "activa.md",
                "# Activa Editada\n\nNuevo cuerpo.\n",
                &doc.disk_hash,
            )
            .expect("save activa");
        assert_eq!(saved.summary.title, "Activa Editada");

        if let Some(title_before) = sibling_initial_title {
            let after_sibling = saved
                .snapshot
                .sheets
                .iter()
                .find(|s| s.rel_path == "Hermanos/hermana.md")
                .map(|s| s.title.clone());
            assert_eq!(
                after_sibling.as_deref(),
                Some(title_before.as_str()),
                "save_sheet must update only activa.md incrementally without re-reading Hermanos/hermana.md"
            );
        }
    }

    #[test]
    fn workspace_open_scans_counts_lightly_and_loads_children_lazily_via_load_folder() {
        let dir = tempdir().expect("tempdir");
        fs::write(dir.path().join("raiz-1.md"), "# Raíz 1\n\nTexto.\n").expect("r1");
        fs::write(dir.path().join("raiz-2.md"), "# Raíz 2\n\nTexto.\n").expect("r2");

        let scriv = dir.path().join("Scrivener");
        let p1 = scriv.join("Parte 1");
        let p2 = scriv.join("Parte 2");
        let empty = dir.path().join("Vacia");
        fs::create_dir_all(&p1).expect("p1");
        fs::create_dir_all(&p2).expect("p2");
        fs::create_dir_all(&empty).expect("empty");

        for i in 1..=6 {
            fs::write(
                scriv.join(format!("directa-{i}.md")),
                format!("# Directa {i}\n\nTexto.\n"),
            )
            .expect("direct");
        }
        for i in 1..=18 {
            fs::write(
                p1.join(format!("p1-{i}.md")),
                format!("# P1 {i}\n\nTexto.\n"),
            )
            .expect("p1 file");
            fs::write(
                p2.join(format!("p2-{i}.md")),
                format!("# P2 {i}\n\nTexto.\n"),
            )
            .expect("p2 file");
        }

        let service = WorkspaceService::default();
        let snap = service.open_workspace(dir.path()).expect("open");

        assert_eq!(snap.tree.sheet_count, 2);
        assert_eq!(snap.tree.total_sheet_count, 44);
        assert_eq!(
            snap.sheets.len(),
            2,
            "open_workspace must load ONLY root direct .md sheets lazily, not nested child folders"
        );
        let scriv_node = snap
            .tree
            .children
            .iter()
            .find(|c| c.rel_path == "Scrivener")
            .expect("Scrivener node");
        assert_eq!(scriv_node.sheet_count, 6);
        assert_eq!(scriv_node.total_sheet_count, 42);
        assert!(
            !scriv_node.loaded,
            "child FolderNode must report loaded: false before load_folder"
        );

        // Lazy load direct sheets only for Scrivener
        let loaded_direct = service
            .load_folder("Scrivener", false)
            .expect("load_folder direct must succeed");
        assert_eq!(loaded_direct.sheets.len(), 8);
        let scriv_after_direct = loaded_direct
            .tree
            .children
            .iter()
            .find(|c| c.rel_path == "Scrivener")
            .expect("Scrivener node");
        assert!(scriv_after_direct.loaded);
        assert!(!scriv_after_direct.children[0].loaded);

        // Recursive load brings all 42 Scrivener sheets + 2 root sheets = 44
        let loaded_recursive = service
            .load_folder("Scrivener", true)
            .expect("load_folder recursive must succeed");
        assert_eq!(loaded_recursive.sheets.len(), 44);
        let scriv_after_rec = loaded_recursive
            .tree
            .children
            .iter()
            .find(|c| c.rel_path == "Scrivener")
            .expect("Scrivener node");
        assert!(scriv_after_rec.children.iter().all(|c| c.loaded));
    }

    #[test]
    fn workspace_service_mounts_multiple_roots_in_parallel_and_rejects_overlap() {
        let dir_a = tempdir().expect("dir_a");
        let dir_b = tempdir().expect("dir_b");
        let sub_a = dir_a.path().join("Subcarpeta");
        fs::create_dir(&sub_a).expect("mkdir sub_a");
        fs::write(dir_a.path().join("uno.md"), "# Uno\n\nTexto A.\n").expect("write a");
        fs::write(dir_b.path().join("dos.md"), "# Dos\n\nTexto B.\n").expect("write b");

        let service = WorkspaceService::default();

        let mount_a = service.mount_folder(dir_a.path()).expect("mount dir_a");
        assert_eq!(mount_a.status, MountStatus::Mounted);
        assert_eq!(mount_a.session.roots.len(), 1);

        let mount_b = service.mount_folder(dir_b.path()).expect("mount dir_b");
        assert_eq!(mount_b.status, MountStatus::Mounted);
        assert_eq!(mount_b.session.roots.len(), 2);

        let dup_a = service.mount_folder(dir_a.path()).expect("dup dir_a");
        assert_eq!(dup_a.status, MountStatus::AlreadyMounted);
        assert_eq!(dup_a.root_id, mount_a.root_id);
        assert_eq!(service.list_mounted().roots.len(), 2);

        let overlap_sub = service.mount_folder(&sub_a).expect("overlap sub_a");
        assert_eq!(overlap_sub.status, MountStatus::OverlapsExisting);
        assert_eq!(service.list_mounted().roots.len(), 2);

        let after_unmount = service
            .unmount_folder(&mount_a.root_id)
            .expect("unmount dir_a");
        assert_eq!(after_unmount.roots.len(), 1);
        assert_eq!(after_unmount.roots[0].root_id, mount_b.root_id);
    }

    #[test]
    fn workspace_service_isolates_homonymous_files_and_keeps_disk_yaml_prefix_free() {
        let dir_a = tempdir().expect("dir_a");
        let dir_b = tempdir().expect("dir_b");
        let path_a = dir_a.path().join("inicio.md");
        let path_b = dir_b.path().join("inicio.md");
        fs::write(&path_a, "# Inicio Novela\n\nCapítulo de A.\n").expect("write a");
        fs::write(&path_b, "# Inicio Ensayo\n\nNotas de B.\n").expect("write b");

        let service = WorkspaceService::default();
        let mount_a = service.mount_folder(dir_a.path()).expect("mount a");
        let mount_b = service.mount_folder(dir_b.path()).expect("mount b");

        let rel_a = format!("root::{}::inicio.md", mount_a.root_id);
        let rel_b = format!("root::{}::inicio.md", mount_b.root_id);

        let doc_a = service.read_sheet(&rel_a).expect("read a");
        let doc_b = service.read_sheet(&rel_b).expect("read b");
        assert_eq!(doc_a.summary.title, "Inicio Novela");
        assert_eq!(doc_b.summary.title, "Inicio Ensayo");

        service
            .save_sheet(
                &rel_a,
                "# Inicio Novela Editado\n\nTexto nuevo en A.\n",
                &doc_a.disk_hash,
            )
            .expect("save a");
        service
            .update_sheet_meta(
                &rel_b,
                &SheetMetaPatch {
                    keywords: Some(vec!["ensayo".to_string()]),
                    ..Default::default()
                },
            )
            .expect("meta b");

        let raw_a = fs::read_to_string(&path_a).expect("raw a");
        let raw_b = fs::read_to_string(&path_b).expect("raw b");
        assert!(raw_a.contains("Texto nuevo en A."));
        assert!(raw_b.contains("Notas de B."));
        assert!(raw_b.contains("ensayo"));
        assert!(!raw_a.contains("root::"));
        assert!(!raw_b.contains("root::"));
    }

    #[test]
    fn workspace_service_duplicates_and_creates_sheet_after_updating_order_manifest() {
        let dir = tempdir().expect("dir");
        fs::write(dir.path().join("uno.md"), "# Uno\n\nTexto uno.\n").expect("write uno");
        fs::write(dir.path().join("dos.md"), "# Dos\n\nTexto dos.\n").expect("write dos");
        fs::write(
            dir.path().join("rota.md"),
            "---\nstatus: [malformed\n---\n# Rota\n",
        )
        .expect("write rota");

        let service = WorkspaceService::default();
        service.open_workspace(dir.path()).expect("open");
        service
            .set_folder_order(
                "",
                vec![
                    "uno.md".to_string(),
                    "dos.md".to_string(),
                    "rota.md".to_string(),
                ],
            )
            .expect("order");

        // Duplicate uno.md -> inserted immediately after uno.md
        let dup = service.duplicate_sheet("uno.md").expect("duplicate uno");
        assert!(dup.created_rel_path.contains("uno"));
        let names_after_dup: Vec<String> = dup
            .snapshot
            .sheets
            .iter()
            .map(|s| s.file_name.clone())
            .collect();
        assert_eq!(names_after_dup[0], "uno.md");
        assert_eq!(names_after_dup[1], dup.created_rel_path);
        assert_eq!(names_after_dup[2], "dos.md");

        // Create sheet after uno.md -> inserted between uno.md and its copy
        let created = service
            .create_sheet_after("", "uno.md", "Intermedia")
            .expect("create after");
        assert_eq!(created.created_rel_path, "Intermedia.md");
        let names_after_create: Vec<String> = created
            .snapshot
            .sheets
            .iter()
            .map(|s| s.file_name.clone())
            .collect();
        assert_eq!(names_after_create[0], "uno.md");
        assert_eq!(names_after_create[1], "Intermedia.md");

        // Malformed YAML cannot be duplicated
        let err = service
            .duplicate_sheet("rota.md")
            .expect_err("malformed yaml must fail duplicate");
        assert_eq!(err.code, "METADATA_YAML_INVALID");
    }
}
