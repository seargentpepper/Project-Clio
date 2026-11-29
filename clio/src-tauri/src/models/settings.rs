use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum PlatformKind {
    Windows,
    Linux,
    Macos,
}

impl PlatformKind {
    pub fn current() -> Self {
        if cfg!(target_os = "macos") {
            Self::Macos
        } else if cfg!(target_os = "linux") {
            Self::Linux
        } else {
            Self::Windows
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    #[default]
    Light,
    Paper,
    Night,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct PreviousPanels {
    pub library_open: bool,
    pub sheet_list_open: bool,
    pub inspector_open: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct PanelLayoutState {
    pub library_open: bool,
    pub sheet_list_open: bool,
    pub inspector_open: bool,
    pub concentration_mode: bool,
    pub previous_panels: Option<PreviousPanels>,
}

impl Default for PanelLayoutState {
    fn default() -> Self {
        Self {
            library_open: true,
            sheet_list_open: true,
            inspector_open: false,
            concentration_mode: false,
            previous_panels: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct UserSettings {
    pub schema_version: u8,
    pub theme: ThemeMode,
    pub ui_language: String,
    pub layout: PanelLayoutState,
    #[serde(default)]
    pub last_workspace_path: Option<String>,
    #[serde(default)]
    pub recent_workspaces: Vec<String>,
}

impl UserSettings {
    pub fn default_with_locale(locale: String) -> Self {
        Self {
            schema_version: 1,
            theme: ThemeMode::Light,
            ui_language: locale,
            layout: PanelLayoutState::default(),
            last_workspace_path: None,
            recent_workspaces: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct SettingsPatch {
    pub theme: Option<ThemeMode>,
    pub ui_language: Option<String>,
    pub layout: Option<PanelLayoutState>,
    #[serde(default)]
    pub last_workspace_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct LanguageOption {
    pub code: String,
    pub native_name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct BootstrapPayload {
    pub platform: PlatformKind,
    pub app_version: String,
    pub settings: UserSettings,
    pub available_languages: Vec<LanguageOption>,
    pub recovered_from_corrupt_config: bool,
}
