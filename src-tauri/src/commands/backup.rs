use std::sync::Arc;
use tauri::State;

use crate::error::AppError;
use crate::models::stage6::{BackupEntry, BackupResult};
use crate::services::backup_service::{create_backup, list_backups, run_daily_backup_if_needed};
use crate::services::cloud_guard::OsCloudDetector;
use crate::services::workspace_service::WorkspaceService;

#[tauri::command]
#[specta::specta]
pub async fn backup_create_now(
    workspace: State<'_, Arc<WorkspaceService>>,
) -> Result<BackupResult, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || {
        let root = workspace
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        create_backup(&root, &OsCloudDetector)
    })
    .await
    .map_err(|err| AppError::internal(format!("backup_create_now join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn backup_run_daily(
    workspace: State<'_, Arc<WorkspaceService>>,
) -> Result<Option<BackupResult>, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || {
        let root = workspace
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        run_daily_backup_if_needed(&root, &OsCloudDetector)
    })
    .await
    .map_err(|err| AppError::internal(format!("backup_run_daily join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn backup_list(
    workspace: State<'_, Arc<WorkspaceService>>,
) -> Result<Vec<BackupEntry>, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || {
        let root = workspace
            .active_root()
            .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
        list_backups(&root)
    })
    .await
    .map_err(|err| AppError::internal(format!("backup_list join error: {err}")))?
}
