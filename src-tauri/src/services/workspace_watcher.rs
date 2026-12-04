use std::collections::{BTreeSet, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use notify_debouncer_full::notify::{EventKind, RecommendedWatcher, RecursiveMode};
use notify_debouncer_full::{new_debouncer, DebounceEventResult, Debouncer, RecommendedCache};

use crate::error::AppError;
use crate::models::workspace::WorkspaceDeltaEvent;
use crate::services::ignore_rules::{is_ignored_path, is_markdown_file};
use crate::services::path_guard::to_rel_posix_path;
use crate::services::workspace_service::WorkspaceService;

const DEBOUNCE_WINDOW: Duration = Duration::from_millis(120);

pub type DeltaCallback = Arc<dyn Fn(WorkspaceDeltaEvent) + Send + Sync>;

fn is_watched_project_path(path: &Path) -> bool {
    if is_markdown_file(path) || path.is_dir() {
        return true;
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase());
    if ext.as_deref() == Some("bib") {
        return true;
    }
    if !path.exists() {
        return matches!(ext.as_deref(), Some("md" | "markdown" | "bib") | None);
    }
    false
}

fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let raw = path.to_string_lossy();
        if let Some(stripped) = raw.strip_prefix(r"\\?\") {
            return PathBuf::from(stripped);
        }
    }
    path.to_path_buf()
}

const SOLO_WATCHER_KEY: &str = "__solo__";

#[derive(Default)]
pub struct WorkspaceWatcher {
    watchers: Mutex<HashMap<String, Debouncer<RecommendedWatcher, RecommendedCache>>>,
}

impl WorkspaceWatcher {
    fn spawn_debouncer(
        norm_root: PathBuf,
        target_root_id: Option<String>,
        workspace: Arc<WorkspaceService>,
        on_delta: DeltaCallback,
    ) -> Result<Debouncer<RecommendedWatcher, RecommendedCache>, AppError> {
        let watch_target = norm_root.clone();
        let mut debouncer =
            new_debouncer(DEBOUNCE_WINDOW, None, move |result: DebounceEventResult| {
                let Ok(events) = result else {
                    return;
                };

                let mut changed = BTreeSet::new();

                for debounced in events {
                    if matches!(debounced.event.kind, EventKind::Access(_)) {
                        continue;
                    }
                    for raw_path in &debounced.event.paths {
                        let norm_path = strip_verbatim_prefix(raw_path);
                        let Some(rel_str) = to_rel_posix_path(&norm_root, &norm_path) else {
                            continue;
                        };
                        if rel_str.is_empty() {
                            continue;
                        }
                        if is_ignored_path(Path::new(&rel_str)) {
                            continue;
                        }
                        if !is_watched_project_path(&norm_path) {
                            continue;
                        }

                        // Suppress self-echoes recorded by Clio CRUD commands
                        let is_echo = if norm_path.is_file() {
                            let bytes = fs::symlink_metadata(&norm_path).ok().and_then(|meta| {
                                if workspace
                                    .cloud_detector()
                                    .is_cloud_placeholder(&norm_path, &meta)
                                {
                                    None
                                } else {
                                    fs::read(&norm_path).ok()
                                }
                            });
                            workspace
                                .fingerprints()
                                .is_self_echo(&norm_path, bytes.as_deref())
                        } else {
                            workspace.fingerprints().is_self_echo(&norm_path, None)
                        };

                        if is_echo {
                            continue;
                        }

                        changed.insert(rel_str);
                    }
                }

                if changed.is_empty() {
                    return;
                }

                workspace.fingerprints().prune_expired();
                let changed_paths: Vec<String> = changed.into_iter().collect();
                if let Some(ref root_id) = target_root_id {
                    if let Ok((snapshot, scoped_paths)) =
                        workspace.refresh_changed_paths_for_root(root_id, &changed_paths)
                    {
                        on_delta(WorkspaceDeltaEvent {
                            snapshot,
                            changed_paths: scoped_paths,
                            root_id: Some(root_id.clone()),
                        });
                    }
                } else if let Ok(snapshot) = workspace.refresh_changed_paths(&changed_paths) {
                    on_delta(WorkspaceDeltaEvent {
                        snapshot,
                        changed_paths,
                        root_id: None,
                    });
                }
            })
            .map_err(|e| {
                AppError::internal(format!("Failed initializing filesystem watcher: {e}"))
            })?;

        debouncer
            .watch(&watch_target, RecursiveMode::Recursive)
            .map_err(|e| {
                AppError::internal(format!(
                    "Failed watching workspace '{}': {e}",
                    watch_target.display()
                ))
            })?;

        Ok(debouncer)
    }

    pub fn watch_root(
        &self,
        root: &Path,
        workspace: Arc<WorkspaceService>,
        on_delta: DeltaCallback,
    ) -> Result<(), AppError> {
        let canon_root = fs::canonicalize(root).map_err(|e| {
            AppError::not_found(format!(
                "Cannot watch workspace root '{}': {e}",
                root.display()
            ))
        })?;
        let norm_root = strip_verbatim_prefix(&canon_root);
        let debouncer = Self::spawn_debouncer(norm_root, None, workspace, on_delta)?;

        if let Ok(mut guard) = self.watchers.lock() {
            guard.clear();
            guard.insert(SOLO_WATCHER_KEY.to_string(), debouncer);
        }

        Ok(())
    }

    pub fn watch_mounted_root(
        &self,
        root_id: String,
        root: &Path,
        workspace: Arc<WorkspaceService>,
        on_delta: DeltaCallback,
    ) -> Result<(), AppError> {
        let canon_root = fs::canonicalize(root).map_err(|e| {
            AppError::not_found(format!(
                "Cannot watch workspace root '{}': {e}",
                root.display()
            ))
        })?;
        let norm_root = strip_verbatim_prefix(&canon_root);
        let debouncer =
            Self::spawn_debouncer(norm_root, Some(root_id.clone()), workspace, on_delta)?;

        if let Ok(mut guard) = self.watchers.lock() {
            guard.remove(SOLO_WATCHER_KEY);
            guard.insert(root_id, debouncer);
        }

        Ok(())
    }

    pub fn has_watcher(&self, root_id: &str) -> bool {
        self.watchers
            .lock()
            .map(|guard| guard.contains_key(root_id))
            .unwrap_or(false)
    }

    pub fn unwatch_root(&self, root_id: &str) {
        if let Ok(mut guard) = self.watchers.lock() {
            guard.remove(root_id);
            if root_id == "solo" {
                guard.remove(SOLO_WATCHER_KEY);
            }
        }
    }

    pub fn stop(&self) {
        if let Ok(mut guard) = self.watchers.lock() {
            guard.clear();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::sync::mpsc;
    use std::time::{Duration, Instant};
    use tempfile::tempdir;

    #[test]
    fn workspace_watcher_detects_external_create_modify_rename_delete_under_500ms() {
        let dir = tempdir().expect("tempdir");
        let workspace = Arc::new(WorkspaceService::default());
        workspace
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        let (tx, rx) = mpsc::channel::<WorkspaceDeltaEvent>();
        let watcher = WorkspaceWatcher::default();
        watcher
            .watch_root(
                dir.path(),
                Arc::clone(&workspace),
                Arc::new(move |ev| {
                    let _ = tx.send(ev);
                }),
            )
            .expect("watch_root must succeed");

        // 1. External create & modify
        let ext_file = dir.path().join("externa.md");
        let t_create = Instant::now();
        fs::write(&ext_file, "# Externa\n\nCreada desde el explorador.").expect("create external");
        let ev_create = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("must receive create delta under 500ms");
        assert!(t_create.elapsed() < Duration::from_millis(500));
        assert!(ev_create
            .snapshot
            .sheets
            .iter()
            .any(|s| s.rel_path == "externa.md"));

        // External modify
        fs::write(&ext_file, "# Externa Editada\n\nTexto nuevo.").expect("modify external");
        let ev_mod = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("must receive modify delta under 500ms");
        assert!(ev_mod
            .snapshot
            .sheets
            .iter()
            .any(|s| s.rel_path == "externa.md" && s.title == "Externa Editada"));

        // 2. External rename & delete
        let renamed_file = dir.path().join("renombrada.md");
        fs::rename(&ext_file, &renamed_file).expect("rename external");
        let ev_ren = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("must receive rename delta under 500ms");
        assert!(ev_ren
            .snapshot
            .sheets
            .iter()
            .any(|s| s.rel_path == "renombrada.md"));

        fs::remove_file(&renamed_file).expect("delete external");
        let ev_del = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("must receive delete delta under 500ms");
        assert!(ev_del.snapshot.sheets.is_empty());

        // 3. Ignored sync temp artifacts must NOT emit delta
        fs::write(dir.path().join(".syncthing.nota.md.tmp"), "sync").expect("write syncthing tmp");
        fs::write(dir.path().join("nota.md.tmp"), "tmp").expect("write tmp");
        let unexpected = rx.recv_timeout(Duration::from_millis(300));
        assert!(
            unexpected.is_err(),
            "ignored .tmp / .syncthing.*.tmp files must not trigger workspace delta"
        );

        watcher.stop();
    }

    #[test]
    fn workspace_watcher_ignores_binary_and_multimedia_writes_without_reading_bytes() {
        let dir = tempdir().expect("tempdir");
        let workspace = Arc::new(WorkspaceService::default());
        workspace
            .open_workspace(dir.path())
            .expect("open_workspace must succeed");

        let (tx, rx) = mpsc::channel::<WorkspaceDeltaEvent>();
        let watcher = WorkspaceWatcher::default();
        watcher
            .watch_root(
                dir.path(),
                Arc::clone(&workspace),
                Arc::new(move |ev| {
                    let _ = tx.send(ev);
                }),
            )
            .expect("watch_root must succeed");

        fs::write(dir.path().join("pelicula.mp4"), vec![0u8; 4096]).expect("write mp4");
        fs::write(dir.path().join("archivo.bin"), vec![1u8; 4096]).expect("write bin");
        fs::write(dir.path().join("imagen.png"), vec![2u8; 1024]).expect("write png");

        let unexpected = rx.recv_timeout(Duration::from_millis(300));
        assert!(
            unexpected.is_err(),
            "binary/multimedia files must not emit WorkspaceDeltaEvent: {:?}",
            unexpected.ok().map(|e| e.changed_paths)
        );

        fs::write(dir.path().join("escena.md"), "# Escena válida\n\nTexto.\n").expect("write md");
        let md_event = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("valid .md write must emit delta under 500ms");
        assert!(md_event.changed_paths.iter().any(|p| p == "escena.md"));

        watcher.stop();
    }

    #[test]
    fn workspace_unmount_stops_only_target_watcher_and_keeps_siblings_active() {
        let dir_a = tempdir().expect("dir_a");
        let dir_b = tempdir().expect("dir_b");
        let workspace = Arc::new(WorkspaceService::default());
        let mount_a = workspace.mount_folder(dir_a.path()).expect("mount a");
        let mount_b = workspace.mount_folder(dir_b.path()).expect("mount b");

        let (tx, rx) = mpsc::channel::<WorkspaceDeltaEvent>();
        let watcher = WorkspaceWatcher::default();
        let tx_a = tx.clone();
        watcher
            .watch_mounted_root(
                mount_a.root_id.clone(),
                dir_a.path(),
                Arc::clone(&workspace),
                Arc::new(move |ev| {
                    let _ = tx_a.send(ev);
                }),
            )
            .expect("watch mounted a");
        watcher
            .watch_mounted_root(
                mount_b.root_id.clone(),
                dir_b.path(),
                Arc::clone(&workspace),
                Arc::new(move |ev| {
                    let _ = tx.send(ev);
                }),
            )
            .expect("watch mounted b");

        // Unmount root A while keeping root B mounted & watched
        watcher.unwatch_root(&mount_a.root_id);
        workspace
            .unmount_folder(&mount_a.root_id)
            .expect("unmount a");

        fs::write(
            dir_a.path().join("ignorada.md"),
            "# Ignorada\n\nYa desmontada.\n",
        )
        .expect("write a after unmount");
        fs::write(dir_b.path().join("activa.md"), "# Activa\n\nSigue viva.\n")
            .expect("write b after unmount");

        let mut saw_b = false;
        while let Ok(ev) = rx.recv_timeout(Duration::from_millis(550)) {
            assert_ne!(
                ev.root_id.as_deref(),
                Some(mount_a.root_id.as_str()),
                "unmounted root watcher must not emit events"
            );
            if ev.root_id.as_deref() == Some(mount_b.root_id.as_str())
                && ev
                    .changed_paths
                    .iter()
                    .any(|p| p == &format!("root::{}::activa.md", mount_b.root_id))
            {
                saw_b = true;
                break;
            }
        }
        assert!(
            saw_b,
            "sibling root B watcher must remain active after unmounting root A"
        );

        watcher.stop();
    }
}
