use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use notify_debouncer_full::notify::{EventKind, RecommendedWatcher, RecursiveMode};
use notify_debouncer_full::{new_debouncer, DebounceEventResult, Debouncer, RecommendedCache};

use crate::error::AppError;
use crate::models::workspace::WorkspaceDeltaEvent;
use crate::services::ignore_rules::is_ignored_path;
use crate::services::path_guard::to_rel_posix_path;
use crate::services::workspace_service::WorkspaceService;

const DEBOUNCE_WINDOW: Duration = Duration::from_millis(120);

pub type DeltaCallback = Arc<dyn Fn(WorkspaceDeltaEvent) + Send + Sync>;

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

#[derive(Default)]
pub struct WorkspaceWatcher {
    active: Mutex<Option<Debouncer<RecommendedWatcher, RecommendedCache>>>,
}

impl WorkspaceWatcher {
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
                if let Ok(snapshot) = workspace.refresh_active_workspace() {
                    on_delta(WorkspaceDeltaEvent {
                        snapshot,
                        changed_paths: changed.into_iter().collect(),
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

        if let Ok(mut guard) = self.active.lock() {
            *guard = Some(debouncer);
        }

        Ok(())
    }

    pub fn stop(&self) {
        if let Ok(mut guard) = self.active.lock() {
            *guard = None;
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
}
