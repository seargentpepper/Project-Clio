use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::time::UNIX_EPOCH;

use dashmap::DashMap;

use crate::error::AppError;
use crate::models::workspace::{FolderNode, SheetMetadata, SheetSummary, WorkspaceSnapshot};
use crate::services::cloud_guard::{CloudDetector, OsCloudDetector};
use crate::services::ignore_rules::{is_markdown_file, should_ignore_dir_name};
use crate::services::markdown_parser::parse_markdown_document;
use crate::services::order_resolver::sort_entries_for_dir;
use crate::services::path_guard::{
    resolve_contained_path, to_rel_posix_path, validate_single_segment_name,
};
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

pub struct WorkspaceService {
    active_root: RwLock<Option<PathBuf>>,
    sheets_index: DashMap<String, SheetSummary>,
    cloud_detector: Arc<dyn CloudDetector>,
    fingerprints: WriteFingerprintRegistry,
}

impl Default for WorkspaceService {
    fn default() -> Self {
        Self::new(Arc::new(OsCloudDetector))
    }
}

impl WorkspaceService {
    pub fn new(cloud_detector: Arc<dyn CloudDetector>) -> Self {
        Self {
            active_root: RwLock::new(None),
            sheets_index: DashMap::new(),
            cloud_detector,
            fingerprints: WriteFingerprintRegistry::default(),
        }
    }

    pub fn fingerprints(&self) -> &WriteFingerprintRegistry {
        &self.fingerprints
    }

    pub fn active_root(&self) -> Option<PathBuf> {
        self.active_root.read().ok().and_then(|guard| guard.clone())
    }

    pub fn cloud_detector(&self) -> &Arc<dyn CloudDetector> {
        &self.cloud_detector
    }

    pub fn indexed_sheet_count(&self) -> usize {
        self.sheets_index.len()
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

        let snapshot = self.scan_root(&canon_root)?;

        if let Ok(mut guard) = self.active_root.write() {
            *guard = Some(canon_root);
        }

        self.sheets_index.clear();
        for sheet in &snapshot.sheets {
            self.sheets_index
                .insert(sheet.rel_path.clone(), sheet.clone());
        }

        Ok(snapshot)
    }

    pub fn refresh_active_workspace(&self) -> Result<WorkspaceSnapshot, AppError> {
        let root = self
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        self.open_workspace(&root)
    }

    pub fn create_folder(
        &self,
        _parent_rel_path: &str,
        _name: &str,
    ) -> Result<WorkspaceSnapshot, AppError> {
        Err(AppError::internal("fs_create_folder not implemented yet"))
    }

    fn scan_root(&self, canon_root: &Path) -> Result<WorkspaceSnapshot, AppError> {
        let root_display = clean_display_path(canon_root);
        let root_name = canon_root
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|s| !s.is_empty())
            .map(ToOwned::to_owned)
            .unwrap_or_else(|| root_display.clone());

        let mut all_sheets = Vec::new();
        let tree = self.scan_directory(canon_root, canon_root, &root_name, &mut all_sheets)?;

        Ok(WorkspaceSnapshot {
            root_path: root_display,
            root_name,
            tree,
            sheets: all_sheets,
        })
    }

    fn scan_directory(
        &self,
        root: &Path,
        dir: &Path,
        dir_name: &str,
        all_sheets: &mut Vec<SheetSummary>,
    ) -> Result<FolderNode, AppError> {
        let rel_path = to_rel_posix_path(root, dir).unwrap_or_default();
        let read_dir = fs::read_dir(dir).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot read directory '{}': {e}", dir.display()))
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
        sort_entries_for_dir(dir, &mut md_files, |(name, _)| name.as_str());

        let mut local_sheets = Vec::with_capacity(md_files.len());
        for (file_name, file_path) in md_files {
            if let Some(summary) = self.build_sheet_summary(root, &rel_path, &file_name, &file_path) {
                local_sheets.push(summary);
            }
        }

        let sheet_count = local_sheets.len() as u32;
        all_sheets.extend(local_sheets);

        let mut children = Vec::with_capacity(subdirs.len());
        let mut total_sheet_count = sheet_count;

        for (sub_name, sub_path) in subdirs {
            if let Ok(child_node) = self.scan_directory(root, &sub_path, &sub_name, all_sheets) {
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

        // Assertion 1: Full nested tree and sheets indexed
        assert_eq!(snap.tree.children.len(), 1);
        assert_eq!(snap.tree.children[0].name, "Acto 1");
        assert_eq!(snap.tree.children[0].total_sheet_count, 1);
        assert_eq!(snap.tree.children[0].children[0].name, "Escenas");
        assert_eq!(snap.sheets.len(), 1);
        assert_eq!(snap.sheets[0].rel_path, "Acto 1/Escenas/escena-1.md");
        assert_eq!(snap.sheets[0].title, "Llegada");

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
        let started = Instant::now();
        let snap = service
            .open_workspace(dir.path())
            .expect("open_workspace must succeed for 200 files");
        let elapsed = started.elapsed();

        assert_eq!(snap.sheets.len(), 200);
        assert_eq!(service.indexed_sheet_count(), 200);
        assert_eq!(snap.tree.total_sheet_count, 200);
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
}
