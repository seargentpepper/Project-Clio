use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, State};
use tauri_specta::Event;

use crate::error::AppError;
use crate::models::stage6::ImportResult;
use crate::services::import_service::{
    import_manuscript_files as run_import_manuscripts, import_neo_library as run_import_neo,
};
use crate::services::workspace_service::WorkspaceService;

#[tauri::command]
#[specta::specta]
pub async fn import_neo_library(
    app: AppHandle,
    source_neo_dir: String,
    target_clio_dir: String,
) -> Result<ImportResult, AppError> {
    let src = source_neo_dir.trim().to_string();
    let dst = target_clio_dir.trim().to_string();
    if src.is_empty() || dst.is_empty() {
        return Err(AppError::invalid_path(
            "Source NEO folder and destination Clio folder are required",
        ));
    }
    tokio::task::spawn_blocking(move || {
        run_import_neo(&PathBuf::from(src), &PathBuf::from(dst), |ev| {
            let _ = ev.emit(&app);
        })
    })
    .await
    .map_err(|err| AppError::internal(format!("import_neo_library join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn import_manuscript_files(
    app: AppHandle,
    workspace: State<'_, Arc<WorkspaceService>>,
    source_paths: Vec<String>,
    target_folder_rel_path: String,
) -> Result<ImportResult, AppError> {
    if source_paths.is_empty() {
        return Err(AppError::invalid_path(
            "No source files selected for import",
        ));
    }
    let workspace = Arc::clone(&workspace);
    let paths: Vec<PathBuf> = source_paths.into_iter().map(PathBuf::from).collect();
    tokio::task::spawn_blocking(move || {
        run_import_manuscripts(&workspace, &paths, &target_folder_rel_path, |ev| {
            let _ = ev.emit(&app);
        })
    })
    .await
    .map_err(|err| AppError::internal(format!("import_manuscript_files join error: {err}")))?
}
