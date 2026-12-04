use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

use crate::error::AppError;
use crate::models::settings::{SettingsPatch, UserSettings};
use crate::services::locale_detector::{
    detect_system_locale, resolve_supported_locale, validate_bcp47_code,
};

#[derive(Debug, Clone)]
pub struct LoadedSettings {
    pub settings: UserSettings,
    pub recovered_from_corrupt_config: bool,
}

#[derive(Debug, Clone)]
pub struct SettingsStore {
    config_dir: PathBuf,
}

impl SettingsStore {
    pub fn new(config_dir: impl Into<PathBuf>) -> Self {
        Self {
            config_dir: config_dir.into(),
        }
    }

    pub fn settings_path(&self) -> PathBuf {
        self.config_dir.join("settings.json")
    }

    pub fn backup_path(&self) -> PathBuf {
        self.config_dir.join("settings.json.bak")
    }

    pub fn config_dir(&self) -> &Path {
        &self.config_dir
    }

    fn normalize(mut settings: UserSettings) -> UserSettings {
        settings.schema_version = 1;
        settings.ui_language = resolve_supported_locale(&settings.ui_language);
        settings.layout.clamp_widths();
        settings.clamp_zoom();
        settings
    }

    fn try_parse_file(path: &Path) -> Option<UserSettings> {
        let bytes = fs::read(path).ok()?;
        let parsed = serde_json::from_slice::<UserSettings>(&bytes).ok()?;
        Some(Self::normalize(parsed))
    }

    fn log_diagnostic(&self, detail: &str) {
        let _ = fs::create_dir_all(&self.config_dir);
        let log_path = self.config_dir.join("clio-diagnostics.log");
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path) {
            let _ = writeln!(file, "[settings-recovery] {detail}");
        }
    }

    pub fn load_or_recover(&self) -> LoadedSettings {
        let primary = self.settings_path();
        if !primary.exists() {
            return LoadedSettings {
                settings: UserSettings::default_with_locale(detect_system_locale()),
                recovered_from_corrupt_config: false,
            };
        }

        if let Some(valid) = Self::try_parse_file(&primary) {
            return LoadedSettings {
                settings: valid,
                recovered_from_corrupt_config: false,
            };
        }

        let backup = self.backup_path();
        if let Some(restored) = Self::try_parse_file(&backup) {
            self.log_diagnostic("settings.json was corrupt; restored from settings.json.bak");
            return LoadedSettings {
                settings: restored,
                recovered_from_corrupt_config: true,
            };
        }

        self.log_diagnostic(
            "settings.json was corrupt and no valid .bak existed; applied safe defaults",
        );
        LoadedSettings {
            settings: UserSettings::default_with_locale(detect_system_locale()),
            recovered_from_corrupt_config: true,
        }
    }

    pub fn apply_patch(&self, patch: SettingsPatch) -> Result<UserSettings, AppError> {
        let mut next = self.load_or_recover().settings;

        if let Some(theme) = patch.theme {
            next.theme = theme;
        }
        if let Some(raw_lang) = patch.ui_language {
            next.ui_language = validate_bcp47_code(&raw_lang)?;
        }
        if let Some(mut layout) = patch.layout {
            layout.clamp_widths();
            next.layout = layout;
        }
        if let Some(ws_path) = patch.last_workspace_path {
            next.last_workspace_path = Some(ws_path.clone());
            next.recent_workspaces.retain(|p| p != &ws_path);
            next.recent_workspaces.insert(0, ws_path);
            next.recent_workspaces.truncate(10);
        }
        if let Some(recents) = patch.recent_workspaces {
            let mut clean = Vec::with_capacity(recents.len());
            for raw in recents {
                let trimmed = raw.trim();
                if !trimmed.is_empty() && !clean.iter().any(|existing: &String| existing == trimmed)
                {
                    clean.push(trimmed.to_string());
                    if clean.len() >= 10 {
                        break;
                    }
                }
            }
            next.recent_workspaces = clean;
            if let Some(ref last) = next.last_workspace_path {
                if !next.recent_workspaces.iter().any(|p| p == last) {
                    next.last_workspace_path = None;
                }
            }
        }
        if let Some(editor) = patch.editor {
            next.editor = editor;
        }
        if let Some(ui_zoom) = patch.ui_zoom_pct {
            next.ui_zoom_pct = ui_zoom;
        }
        if let Some(editor_zoom) = patch.editor_zoom_pct {
            next.editor_zoom_pct = editor_zoom;
        }
        if let Some(spell_lang) = patch.spell_language {
            let trimmed = spell_lang.trim();
            next.spell_language = if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.to_string())
            };
        }
        if let Some(workspaces) = patch.backup_enabled_workspaces {
            let mut clean = Vec::with_capacity(workspaces.len());
            for raw in workspaces {
                let trimmed = raw.trim();
                if !trimmed.is_empty() && !clean.iter().any(|existing: &String| existing == trimmed)
                {
                    clean.push(trimmed.to_string());
                }
            }
            next.backup_enabled_workspaces = clean;
        }
        if let Some(hide_empty) = patch.hide_empty_folders {
            next.hide_empty_folders = hide_empty;
        }
        next.clamp_zoom();
        next.schema_version = 1;

        self.write_atomic(&next)?;
        Ok(next)
    }

    pub fn write_atomic(&self, settings: &UserSettings) -> Result<(), AppError> {
        fs::create_dir_all(&self.config_dir)
            .map_err(|err| Self::map_io_error("create config_dir", err))?;

        let primary = self.settings_path();
        if primary.exists() && Self::try_parse_file(&primary).is_some() {
            let _ = fs::copy(&primary, self.backup_path());
        }

        let payload = serde_json::to_vec_pretty(settings)
            .map_err(|err| AppError::internal(format!("serialize settings: {err}")))?;

        let mut tmp = tempfile::NamedTempFile::new_in(&self.config_dir)
            .map_err(|err| Self::map_io_error("create NamedTempFile", err))?;
        tmp.write_all(&payload)
            .map_err(|err| Self::map_io_error("write NamedTempFile", err))?;
        tmp.as_file()
            .sync_all()
            .map_err(|err| Self::map_io_error("sync_all NamedTempFile", err))?;
        tmp.persist(&primary)
            .map_err(|err| Self::map_io_error("persist NamedTempFile", err.error))?;

        Ok(())
    }

    fn map_io_error(context: &str, err: std::io::Error) -> AppError {
        if err.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("{context}: {err}"))
        } else {
            AppError::atomic_write_failed(format!("{context}: {err}"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::settings::ThemeMode;
    use tempfile::tempdir;

    #[test]
    fn settings_store_recovers_silently_from_missing_or_corrupt_json_and_uses_bak_when_valid() {
        let dir_missing = tempdir().expect("tempdir");
        let store_missing = SettingsStore::new(dir_missing.path());
        let loaded_missing = store_missing.load_or_recover();
        assert_eq!(loaded_missing.settings.theme, ThemeMode::Light);
        assert!(loaded_missing.settings.layout.library_open);
        assert!(!loaded_missing.recovered_from_corrupt_config);

        let dir_corrupt = tempdir().expect("tempdir");
        let store_corrupt = SettingsStore::new(dir_corrupt.path());
        fs::write(store_corrupt.settings_path(), b"{corrupt_json_truncated")
            .expect("seed corrupt settings");
        let loaded_corrupt = store_corrupt.load_or_recover();
        assert_eq!(loaded_corrupt.settings.theme, ThemeMode::Light);
        assert!(loaded_corrupt.recovered_from_corrupt_config);

        let dir_with_bak = tempdir().expect("tempdir");
        let store_with_bak = SettingsStore::new(dir_with_bak.path());
        let mut bak_settings = UserSettings::default_with_locale("es".to_string());
        bak_settings.theme = ThemeMode::Night;
        fs::write(
            store_with_bak.backup_path(),
            serde_json::to_vec_pretty(&bak_settings).expect("serialize bak"),
        )
        .expect("write bak");
        fs::write(store_with_bak.settings_path(), b"{broken").expect("write broken primary");

        let loaded_bak = store_with_bak.load_or_recover();
        assert_eq!(loaded_bak.settings.theme, ThemeMode::Night);
        assert_eq!(loaded_bak.settings.ui_language, "es");
        assert!(loaded_bak.recovered_from_corrupt_config);
    }

    #[test]
    fn settings_store_deserializes_legacy_stage1_without_editor_field() {
        use crate::models::settings::{EditorSettings, FocusMode, PageWidth};

        let dir = tempdir().expect("tempdir");
        let store = SettingsStore::new(dir.path());
        let legacy_json = r#"{
            "schema_version": 1,
            "theme": "paper",
            "ui_language": "es",
            "layout": {
                "library_open": true,
                "sheet_list_open": true,
                "inspector_open": false,
                "concentration_mode": false,
                "previous_panels": null
            },
            "last_workspace_path": "/demo/novela",
            "recent_workspaces": ["/demo/novela"]
        }"#;
        fs::write(store.settings_path(), legacy_json).expect("seed legacy stage1 json");

        let loaded = store.load_or_recover();
        assert!(!loaded.recovered_from_corrupt_config);
        assert_eq!(loaded.settings.theme, ThemeMode::Paper);
        assert_eq!(loaded.settings.editor.page_width, PageWidth::Regular);
        assert!(!loaded.settings.editor.typewriter_mode);
        assert_eq!(loaded.settings.editor.focus_mode, FocusMode::Off);
        assert!(loaded.settings.editor.smart_typography);
        assert!(!loaded.settings.editor.vim_mode);

        let updated = store
            .apply_patch(SettingsPatch {
                editor: Some(EditorSettings {
                    page_width: PageWidth::Wide,
                    typewriter_mode: true,
                    focus_mode: FocusMode::Paragraph,
                    smart_typography: true,
                    vim_mode: true,
                }),
                ..Default::default()
            })
            .expect("apply editor patch");
        assert_eq!(updated.editor.page_width, PageWidth::Wide);
        assert!(updated.editor.typewriter_mode);
        assert_eq!(updated.editor.focus_mode, FocusMode::Paragraph);
        assert!(updated.editor.vim_mode);

        let reloaded = SettingsStore::new(dir.path()).load_or_recover();
        assert_eq!(reloaded.settings.editor, updated.editor);

        let conflict_err = AppError::concurrent_conflict("hash mismatch");
        assert_eq!(conflict_err.code, "SYNC_CONFLICT_DETECTED");
        assert!(conflict_err.recoverable);
    }

    #[test]
    fn settings_panel_widths_roundtrip_and_clamp() {
        use crate::models::settings::PanelLayoutState;

        let dir = tempdir().expect("tempdir");
        let store = SettingsStore::new(dir.path());

        let updated = store
            .apply_patch(SettingsPatch {
                layout: Some(PanelLayoutState {
                    library_open: true,
                    sheet_list_open: true,
                    inspector_open: false,
                    concentration_mode: false,
                    previous_panels: None,
                    library_width: Some(90),
                    sheet_list_width: Some(900),
                }),
                ..Default::default()
            })
            .expect("apply layout widths");

        assert_eq!(updated.layout.library_width, Some(180));
        assert_eq!(updated.layout.sheet_list_width, Some(420));

        let reloaded = SettingsStore::new(dir.path()).load_or_recover();
        assert_eq!(reloaded.settings.layout.library_width, Some(180));
        assert_eq!(reloaded.settings.layout.sheet_list_width, Some(420));
    }

    #[test]
    fn settings_store_persists_backup_enabled_workspaces_and_hide_empty_folders_with_legacy_compat()
    {
        let dir = tempdir().expect("tempdir");
        let store = SettingsStore::new(dir.path());

        // Legacy settings JSON without stage-7 fields loads cleanly with safe defaults
        let legacy = serde_json::json!({
            "schema_version": 1,
            "theme": "light",
            "ui_language": "es",
            "layout": {
                "library_open": true,
                "sheet_list_open": true,
                "inspector_open": false,
                "concentration_mode": false,
                "previous_panels": null
            }
        });
        fs::write(
            store.settings_path(),
            serde_json::to_vec_pretty(&legacy).expect("serialize legacy"),
        )
        .expect("write legacy");

        let loaded = store.load_or_recover();
        assert!(!loaded.recovered_from_corrupt_config);
        let serialized = serde_json::to_value(&loaded.settings).expect("to_value");
        assert_eq!(
            serialized.get("backup_enabled_workspaces"),
            Some(&serde_json::json!([])),
            "UserSettings must expose backup_enabled_workspaces defaulting to []"
        );
        assert_eq!(
            serialized.get("hide_empty_folders"),
            Some(&serde_json::json!(false)),
            "UserSettings must expose hide_empty_folders defaulting to false"
        );

        let patch: SettingsPatch = serde_json::from_value(serde_json::json!({
            "theme": null,
            "ui_language": null,
            "layout": null,
            "backup_enabled_workspaces": ["/demo/novela", "/demo/novela", "/demo/poesia"],
            "hide_empty_folders": true
        }))
        .expect("deserialize patch");

        let updated = store.apply_patch(patch).expect("apply stage7 patch");
        let updated_val = serde_json::to_value(&updated).expect("updated json");
        assert_eq!(
            updated_val.get("backup_enabled_workspaces"),
            Some(&serde_json::json!(["/demo/novela", "/demo/poesia"]))
        );
        assert_eq!(
            updated_val.get("hide_empty_folders"),
            Some(&serde_json::json!(true))
        );
    }

    #[test]
    fn settings_store_updates_recent_workspaces_and_clears_removed_last_workspace() {
        let dir = tempdir().expect("tempdir");
        let store = SettingsStore::new(dir.path());

        // First open a workspace so last_workspace_path and recent_workspaces are populated
        store
            .apply_patch(SettingsPatch {
                last_workspace_path: Some("/libros/novela".to_string()),
                ..Default::default()
            })
            .expect("seed novela");
        store
            .apply_patch(SettingsPatch {
                last_workspace_path: Some("/notas/ideas".to_string()),
                ..Default::default()
            })
            .expect("seed ideas");

        // Remove /notas/ideas via SettingsPatch.recent_workspaces (deduplicates & clears stale last_workspace_path)
        let patch: SettingsPatch = serde_json::from_value(serde_json::json!({
            "theme": null,
            "ui_language": null,
            "layout": null,
            "recent_workspaces": ["/libros/novela", "/libros/novela", "  ", "/libros/poesia"]
        }))
        .expect("deserialize recent_workspaces patch");

        let updated = store
            .apply_patch(patch)
            .expect("apply recent_workspaces patch");
        assert_eq!(
            updated.recent_workspaces,
            vec!["/libros/novela".to_string(), "/libros/poesia".to_string()]
        );
        assert_eq!(
            updated.last_workspace_path, None,
            "stale last_workspace_path removed from recent_workspaces must be cleared"
        );

        let reloaded = SettingsStore::new(dir.path()).load_or_recover();
        assert_eq!(
            reloaded.settings.recent_workspaces,
            updated.recent_workspaces
        );
        assert_eq!(reloaded.settings.last_workspace_path, None);
    }
}
