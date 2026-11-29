use std::sync::Arc;
use tauri::State;

use crate::error::AppError;
use crate::models::stage6::{SpellCheckResult, SpellLanguageInfo};
use crate::services::settings_store::SettingsStore;
use crate::services::spell_service::SpellService;
use crate::services::workspace_service::WorkspaceService;

#[tauri::command]
#[specta::specta]
pub async fn spell_check_sheet(
    workspace: State<'_, Arc<WorkspaceService>>,
    settings: State<'_, Arc<SettingsStore>>,
    spell: State<'_, Arc<SpellService>>,
    rel_path: String,
    lang: Option<String>,
) -> Result<SpellCheckResult, AppError> {
    let workspace = Arc::clone(&workspace);
    let settings = Arc::clone(&settings);
    let spell = Arc::clone(&spell);
    tokio::task::spawn_blocking(move || {
        let doc = workspace.read_sheet(&rel_path)?;
        let resolved_lang = lang
            .filter(|s| !s.trim().is_empty())
            .or_else(|| {
                let loaded = settings.load_or_recover().settings;
                loaded.spell_language.or(Some(loaded.ui_language))
            })
            .unwrap_or_else(|| "en".to_string());
        spell.check_markdown(&doc.body_markdown, &resolved_lang)
    })
    .await
    .map_err(|err| AppError::internal(format!("spell_check_sheet join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn spell_suggest(
    settings: State<'_, Arc<SettingsStore>>,
    spell: State<'_, Arc<SpellService>>,
    word: String,
    lang: Option<String>,
) -> Result<Vec<String>, AppError> {
    let settings = Arc::clone(&settings);
    let spell = Arc::clone(&spell);
    tokio::task::spawn_blocking(move || {
        let resolved_lang = lang
            .filter(|s| !s.trim().is_empty())
            .or_else(|| {
                let loaded = settings.load_or_recover().settings;
                loaded.spell_language.or(Some(loaded.ui_language))
            })
            .unwrap_or_else(|| "en".to_string());
        spell.suggest(&word, &resolved_lang)
    })
    .await
    .map_err(|err| AppError::internal(format!("spell_suggest join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn spell_learn(
    spell: State<'_, Arc<SpellService>>,
    word: String,
) -> Result<Vec<String>, AppError> {
    let spell = Arc::clone(&spell);
    tokio::task::spawn_blocking(move || spell.learn_word(&word))
        .await
        .map_err(|err| AppError::internal(format!("spell_learn join error: {err}")))?
}

#[tauri::command]
#[specta::specta]
pub async fn spell_list_languages(
    spell: State<'_, Arc<SpellService>>,
) -> Result<Vec<SpellLanguageInfo>, AppError> {
    let spell = Arc::clone(&spell);
    tokio::task::spawn_blocking(move || Ok(spell.list_languages()))
        .await
        .map_err(|err| AppError::internal(format!("spell_list_languages join error: {err}")))?
}
