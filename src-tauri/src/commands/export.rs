use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, State};
use tauri_specta::Event;

use crate::error::AppError;
use crate::models::export::{ExportPreviewResult, ExportRequest, ExportWriteResult};
use crate::services::export::{render_preview, write_export_file};
use crate::services::workspace_service::WorkspaceService;

#[tauri::command]
#[specta::specta]
pub async fn export_render_preview(
    workspace: State<'_, Arc<WorkspaceService>>,
    request: ExportRequest,
) -> Result<ExportPreviewResult, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || render_preview(&workspace, &request))
        .await
        .map_err(|err| AppError::internal(format!("export_render_preview join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn export_write_file(
    app: AppHandle,
    workspace: State<'_, Arc<WorkspaceService>>,
    request: ExportRequest,
    output_path: String,
) -> Result<ExportWriteResult, AppError> {
    let trimmed = output_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::invalid_path("Export output path cannot be empty"));
    }
    let workspace = Arc::clone(&workspace);
    let target = PathBuf::from(trimmed);
    tokio::task::spawn_blocking(move || {
        write_export_file(&workspace, &request, &target, |ev| {
            let _ = ev.emit(&app);
        })
    })
    .await
    .map_err(|err| AppError::internal(format!("export_write_file join error: {err}")))?
}
