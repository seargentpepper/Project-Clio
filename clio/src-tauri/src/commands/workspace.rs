use std::path::PathBuf;
use std::sync::Arc;
use tauri::State;

use crate::error::AppError;
use crate::models::settings::SettingsPatch;
use crate::models::workspace::WorkspaceSnapshot;
use crate::services::settings_store::SettingsStore;
use crate::services::workspace_service::WorkspaceService;

#[tauri::command]
#[specta::specta]
pub async fn workspace_open(
    workspace: State<'_, Arc<WorkspaceService>>,
    settings: State<'_, Arc<SettingsStore>>,
    root_path: String,
) -> Result<WorkspaceSnapshot, AppError> {
    let workspace = Arc::clone(&workspace);
    let settings = Arc::clone(&settings);
    tokio::task::spawn_blocking(move || {
        let snap = workspace.open_workspace(&PathBuf::from(&root_path))?;
        let _ = settings.apply_patch(SettingsPatch {
            last_workspace_path: Some(snap.root_path.clone()),
            ..Default::default()
        });
        Ok(snap)
    })
    .await
    .map_err(|err| AppError::internal(format!("workspace_open join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn fs_create_folder(
    workspace: State<'_, Arc<WorkspaceService>>,
    parent_rel_path: String,
    name: String,
) -> Result<WorkspaceSnapshot, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.create_folder(&parent_rel_path, &name))
        .await
        .map_err(|err| AppError::internal(format!("fs_create_folder join error: {err}")))?
}
