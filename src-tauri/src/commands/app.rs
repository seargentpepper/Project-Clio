use std::sync::Arc;
use tauri::State;

use crate::error::AppError;
use crate::models::settings::{BootstrapPayload, PlatformKind, SettingsPatch, UserSettings};
use crate::services::locale_detector::available_languages;
use crate::services::settings_store::SettingsStore;

pub fn build_bootstrap_payload(store: &SettingsStore) -> Result<BootstrapPayload, AppError> {
    let loaded = store.load_or_recover();
    Ok(BootstrapPayload {
        platform: PlatformKind::current(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        settings: loaded.settings,
        available_languages: available_languages(),
        recovered_from_corrupt_config: loaded.recovered_from_corrupt_config,
    })
}

#[tauri::command]
#[specta::specta]
pub async fn app_bootstrap(
    store: State<'_, Arc<SettingsStore>>,
) -> Result<BootstrapPayload, AppError> {
    let store = Arc::clone(&store);
    tokio::task::spawn_blocking(move || build_bootstrap_payload(&store))
        .await
        .map_err(|err| AppError::internal(format!("app_bootstrap join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn settings_update(
    store: State<'_, Arc<SettingsStore>>,
    patch: SettingsPatch,
) -> Result<UserSettings, AppError> {
    let store = Arc::clone(&store);
    tokio::task::spawn_blocking(move || store.apply_patch(patch))
        .await
        .map_err(|err| AppError::internal(format!("settings_update join error: {err}")))?
}
