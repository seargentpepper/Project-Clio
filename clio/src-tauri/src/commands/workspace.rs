use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, State};
use tauri_specta::Event;

use crate::error::AppError;
use crate::models::settings::SettingsPatch;
use crate::models::workspace::{
    BatchSheetItem, ConflictResolvedEvent, CreateSheetResult, MoveItemResult, RenameItemResult,
    SavedFiltersPayload, SavedSmartFilter, SheetDocument, SheetPreview, SheetSaveOutcome,
    SheetSaveResult, SheetSummary, SmartFilterQuery, SortRuleKind, SplitSheetResult,
    WorkspaceSnapshot, WorkspaceSortRules,
};
use crate::services::settings_store::SettingsStore;
use crate::services::workspace_service::WorkspaceService;
use crate::services::workspace_watcher::WorkspaceWatcher;

#[tauri::command]
#[specta::specta]
pub async fn workspace_open(
    app: AppHandle,
    workspace: State<'_, Arc<WorkspaceService>>,
    watcher: State<'_, Arc<WorkspaceWatcher>>,
    settings: State<'_, Arc<SettingsStore>>,
    root_path: String,
) -> Result<WorkspaceSnapshot, AppError> {
    let workspace = Arc::clone(&workspace);
    let watcher = Arc::clone(&watcher);
    let settings = Arc::clone(&settings);
    tokio::task::spawn_blocking(move || {
        let target_path = PathBuf::from(&root_path);
        let snap = workspace.open_workspace(&target_path)?;
        let _ = settings.apply_patch(SettingsPatch {
            last_workspace_path: Some(snap.root_path.clone()),
            ..Default::default()
        });
        let app_handle = app.clone();
        let _ = watcher.watch_root(
            &target_path,
            Arc::clone(&workspace),
            Arc::new(move |event| {
                let _ = event.emit(&app_handle);
            }),
        );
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

#[tauri::command]
#[specta::specta]
pub async fn fs_create_sheet(
    workspace: State<'_, Arc<WorkspaceService>>,
    parent_rel_path: String,
    name: String,
) -> Result<CreateSheetResult, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.create_sheet(&parent_rel_path, &name))
        .await
        .map_err(|err| AppError::internal(format!("fs_create_sheet join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn fs_rename_item(
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
    new_name: String,
) -> Result<RenameItemResult, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.rename_item(&rel_path, &new_name))
        .await
        .map_err(|err| AppError::internal(format!("fs_rename_item join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn fs_trash_item(
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
) -> Result<WorkspaceSnapshot, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.trash_item(&rel_path))
        .await
        .map_err(|err| AppError::internal(format!("fs_trash_item join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sheet_read_preview(
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
) -> Result<SheetPreview, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.read_sheet_preview(&rel_path))
        .await
        .map_err(|err| AppError::internal(format!("sheet_read_preview join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sheet_read(
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
) -> Result<SheetDocument, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.read_sheet(&rel_path))
        .await
        .map_err(|err| AppError::internal(format!("sheet_read join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sheet_save(
    app: AppHandle,
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
    body_markdown: String,
    expected_hash: String,
) -> Result<SheetSaveResult, AppError> {
    let workspace = Arc::clone(&workspace);
    let rel_for_event = rel_path.clone();
    let result = tokio::task::spawn_blocking(move || {
        workspace.save_sheet(&rel_path, &body_markdown, &expected_hash)
    })
    .await
    .map_err(|err| AppError::internal(format!("sheet_save join error: {err}")))??;

    if result.outcome == SheetSaveOutcome::ConflictResolved {
        if let Some(conflict_rel_path) = result.conflict_rel_path.clone() {
            let conflict_file_name = conflict_rel_path
                .rsplit('/')
                .next()
                .unwrap_or(&conflict_rel_path)
                .to_string();
            let _ = ConflictResolvedEvent {
                original_rel_path: rel_for_event,
                conflict_rel_path,
                conflict_file_name,
            }
            .emit(&app);
        }
    }

    Ok(result)
}

#[tauri::command]
#[specta::specta]
pub async fn folder_set_order(
    workspace: State<'_, Arc<WorkspaceService>>,
    folder_rel_path: String,
    ordered_names: Vec<String>,
) -> Result<WorkspaceSnapshot, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.set_folder_order(&folder_rel_path, ordered_names))
        .await
        .map_err(|err| AppError::internal(format!("folder_set_order join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn fs_move_item(
    workspace: State<'_, Arc<WorkspaceService>>,
    source_rel_path: String,
    target_folder_rel_path: String,
) -> Result<MoveItemResult, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || {
        workspace.move_sheet(&source_rel_path, &target_folder_rel_path)
    })
    .await
    .map_err(|err| AppError::internal(format!("fs_move_item join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sort_rules_get(
    workspace: State<'_, Arc<WorkspaceService>>,
) -> Result<WorkspaceSortRules, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.get_sort_rules())
        .await
        .map_err(|err| AppError::internal(format!("sort_rules_get join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sort_rule_set(
    workspace: State<'_, Arc<WorkspaceService>>,
    folder_rel_path: String,
    rule: SortRuleKind,
) -> Result<WorkspaceSortRules, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.set_sort_rule(&folder_rel_path, rule))
        .await
        .map_err(|err| AppError::internal(format!("sort_rule_set join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn index_query_filter(
    workspace: State<'_, Arc<WorkspaceService>>,
    query: SmartFilterQuery,
) -> Result<Vec<SheetSummary>, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.query_smart_filter(&query))
        .await
        .map_err(|err| AppError::internal(format!("index_query_filter join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn filters_list(
    workspace: State<'_, Arc<WorkspaceService>>,
) -> Result<SavedFiltersPayload, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.list_saved_filters())
        .await
        .map_err(|err| AppError::internal(format!("filters_list join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn filters_save_all(
    workspace: State<'_, Arc<WorkspaceService>>,
    filters: Vec<SavedSmartFilter>,
) -> Result<SavedFiltersPayload, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.save_all_filters(filters))
        .await
        .map_err(|err| AppError::internal(format!("filters_save_all join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sheets_read_batch(
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_paths: Vec<String>,
) -> Result<Vec<BatchSheetItem>, AppError> {
    let workspace = Arc::clone(&workspace);
    tokio::task::spawn_blocking(move || workspace.read_sheets_batch(&rel_paths))
        .await
        .map_err(|err| AppError::internal(format!("sheets_read_batch join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn sheet_split_at_offset(
    app: AppHandle,
    workspace: State<'_, Arc<WorkspaceService>>,
    rel_path: String,
    markdown_before: String,
    markdown_after: String,
    expected_hash: String,
) -> Result<SplitSheetResult, AppError> {
    let workspace = Arc::clone(&workspace);
    let rel_for_event = rel_path.clone();
    let result = tokio::task::spawn_blocking(move || {
        workspace.split_sheet_at_offset(
            &rel_path,
            &markdown_before,
            &markdown_after,
            &expected_hash,
        )
    })
    .await
    .map_err(|err| AppError::internal(format!("sheet_split_at_offset join error: {err}")))??;

    if result.original_save.outcome == SheetSaveOutcome::ConflictResolved {
        if let Some(conflict_rel_path) = result.original_save.conflict_rel_path.clone() {
            let conflict_file_name = conflict_rel_path
                .rsplit('/')
                .next()
                .unwrap_or(&conflict_rel_path)
                .to_string();
            let _ = ConflictResolvedEvent {
                original_rel_path: rel_for_event,
                conflict_rel_path,
                conflict_file_name,
            }
            .emit(&app);
        }
    }

    Ok(result)
}
