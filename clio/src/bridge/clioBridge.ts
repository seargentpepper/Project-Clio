import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  commands,
  type AppError,
  type BootstrapPayload,
  type LanguageOption,
  type PanelLayoutState,
  type PlatformKind,
  type Result as IpcResult,
  type SettingsPatch,
  type ThemeMode,
  type UserSettings,
} from '../ipc/bindings';

export type {
  AppError,
  BootstrapPayload,
  IpcResult,
  LanguageOption,
  PanelLayoutState,
  PlatformKind,
  SettingsPatch,
  ThemeMode,
  UserSettings,
};

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'de', native_name: 'Deutsch' },
  { code: 'de-CH', native_name: 'Deutsch (Schweiz)' },
  { code: 'el', native_name: 'Ελληνικά' },
  { code: 'en', native_name: 'English' },
  { code: 'es', native_name: 'Español' },
  { code: 'fr', native_name: 'Français' },
  { code: 'fr-CA', native_name: 'Français (Canada)' },
  { code: 'hu', native_name: 'Magyar' },
  { code: 'it', native_name: 'Italiano' },
  { code: 'ko', native_name: '한국어' },
  { code: 'nl', native_name: 'Nederlands' },
  { code: 'pl', native_name: 'Polski' },
  { code: 'pt', native_name: 'Português' },
  { code: 'pt-PT', native_name: 'Português (Portugal)' },
  { code: 'ro', native_name: 'Română' },
  { code: 'ru', native_name: 'Русский' },
  { code: 'tr', native_name: 'Türkçe' },
  { code: 'uk', native_name: 'Українська' },
  { code: 'vi', native_name: 'Tiếng Việt' },
];

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function detectBrowserPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('mac')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}

let browserSettingsCache: UserSettings = {
  schema_version: 1,
  theme: 'light',
  ui_language: 'en',
  layout: {
    library_open: true,
    sheet_list_open: true,
    inspector_open: false,
    concentration_mode: false,
    previous_panels: null,
  },
  last_workspace_path: null,
  recent_workspaces: [],
};

export interface ClioBridge {
  bootstrap(): Promise<IpcResult<BootstrapPayload, AppError>>;
  updateSettings(patch: SettingsPatch): Promise<IpcResult<UserSettings, AppError>>;
  minimizeWindow(): Promise<void>;
  toggleMaximizeWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  startDraggingWindow(): Promise<void>;
}

export const clioBridge: ClioBridge = {
  async bootstrap() {
    if (isTauriRuntime()) {
      return commands.appBootstrap();
    }
    return {
      status: 'ok',
      data: {
        platform: detectBrowserPlatform(),
        app_version: '0.1.0',
        settings: { ...browserSettingsCache, layout: { ...browserSettingsCache.layout } },
        available_languages: FALLBACK_LANGUAGES,
        recovered_from_corrupt_config: false,
      },
    };
  },

  async updateSettings(patch: SettingsPatch) {
    if (isTauriRuntime()) {
      return commands.settingsUpdate(patch);
    }
    browserSettingsCache = {
      ...browserSettingsCache,
      theme: patch.theme ?? browserSettingsCache.theme,
      ui_language: patch.ui_language ?? browserSettingsCache.ui_language,
      layout: patch.layout ?? browserSettingsCache.layout,
    };
    return { status: 'ok', data: browserSettingsCache };
  },

  async minimizeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().minimize();
    }
  },

  async toggleMaximizeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().toggleMaximize();
    }
  },

  async closeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().close();
    }
  },

  async startDraggingWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().startDragging();
    }
  },
};
