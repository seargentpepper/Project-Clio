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
    #[serde(default)]
    pub library_width: Option<u16>,
    #[serde(default)]
    pub sheet_list_width: Option<u16>,
}

impl PanelLayoutState {
    pub const MIN_LIBRARY_WIDTH: u16 = 180;
    pub const MAX_LIBRARY_WIDTH: u16 = 360;
    pub const MIN_SHEET_LIST_WIDTH: u16 = 220;
    pub const MAX_SHEET_LIST_WIDTH: u16 = 420;

    pub fn clamp_widths(&mut self) {
        if let Some(w) = self.library_width {
            self.library_width = Some(w.clamp(Self::MIN_LIBRARY_WIDTH, Self::MAX_LIBRARY_WIDTH));
        }
        if let Some(w) = self.sheet_list_width {
            self.sheet_list_width =
                Some(w.clamp(Self::MIN_SHEET_LIST_WIDTH, Self::MAX_SHEET_LIST_WIDTH));
        }
    }
}

impl Default for PanelLayoutState {
    fn default() -> Self {
        Self {
            library_open: true,
            sheet_list_open: true,
            inspector_open: false,
            concentration_mode: false,
            previous_panels: None,
            library_width: None,
            sheet_list_width: None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "lowercase")]
pub enum PageWidth {
    #[default]
    Regular,
    Wide,
    Wider,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "lowercase")]
pub enum FocusMode {
    #[default]
    Off,
    Paragraph,
    Sentence,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct EditorSettings {
    #[serde(default)]
    pub page_width: PageWidth,
    #[serde(default)]
    pub typewriter_mode: bool,
    #[serde(default)]
    pub focus_mode: FocusMode,
    #[serde(default = "default_true")]
    pub smart_typography: bool,
    #[serde(default)]
    pub vim_mode: bool,
}

impl Default for EditorSettings {
    fn default() -> Self {
        Self {
            page_width: PageWidth::Regular,
            typewriter_mode: false,
            focus_mode: FocusMode::Off,
            smart_typography: true,
            vim_mode: false,
        }
    }
}

fn default_zoom_pct() -> u16 {
    100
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
    #[serde(default)]
    pub editor: EditorSettings,
    #[serde(default = "default_zoom_pct")]
    pub ui_zoom_pct: u16,
    #[serde(default = "default_zoom_pct")]
    pub editor_zoom_pct: u16,
    #[serde(default)]
    pub spell_language: Option<String>,
    #[serde(default)]
    pub backup_enabled_workspaces: Vec<String>,
    #[serde(default)]
    pub hide_empty_folders: bool,
}

impl UserSettings {
    pub const MIN_UI_ZOOM_PCT: u16 = 85;
    pub const MAX_UI_ZOOM_PCT: u16 = 135;
    pub const MIN_EDITOR_ZOOM_PCT: u16 = 75;
    pub const MAX_EDITOR_ZOOM_PCT: u16 = 180;

    pub fn clamp_zoom(&mut self) {
        self.ui_zoom_pct = self
            .ui_zoom_pct
            .clamp(Self::MIN_UI_ZOOM_PCT, Self::MAX_UI_ZOOM_PCT);
        self.editor_zoom_pct = self
            .editor_zoom_pct
            .clamp(Self::MIN_EDITOR_ZOOM_PCT, Self::MAX_EDITOR_ZOOM_PCT);
    }

    pub fn default_with_locale(locale: String) -> Self {
        Self {
            schema_version: 1,
            theme: ThemeMode::Light,
            ui_language: locale,
            layout: PanelLayoutState::default(),
            last_workspace_path: None,
            recent_workspaces: Vec::new(),
            editor: EditorSettings::default(),
            ui_zoom_pct: 100,
            editor_zoom_pct: 100,
            spell_language: None,
            backup_enabled_workspaces: Vec::new(),
            hide_empty_folders: false,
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
    #[serde(default)]
    pub recent_workspaces: Option<Vec<String>>,
    #[serde(default)]
    pub editor: Option<EditorSettings>,
    #[serde(default)]
    pub ui_zoom_pct: Option<u16>,
    #[serde(default)]
    pub editor_zoom_pct: Option<u16>,
    #[serde(default)]
    pub spell_language: Option<String>,
    #[serde(default)]
    pub backup_enabled_workspaces: Option<Vec<String>>,
    #[serde(default)]
    pub hide_empty_folders: Option<bool>,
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
