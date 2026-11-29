import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type LanguageOption,
  type PanelLayoutState,
  type PlatformKind,
  type SettingsPatch,
  type ThemeMode,
} from '../bridge/clioBridge';
import { getSupportedLocales, setActiveLocale, t } from '../i18n';

export interface AppState {
  hydrated: boolean;
  platform: PlatformKind;
  theme: ThemeMode;
  locale: string;
  availableLanguages: LanguageOption[];
  layout: PanelLayoutState;
  commandPaletteOpen: boolean;
  hydrateFromBootstrap: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setLocale: (code: string) => Promise<void>;
  toggleLibrary: () => Promise<void>;
  toggleSheetList: () => Promise<void>;
  toggleInspector: () => Promise<void>;
  toggleConcentrationMode: () => Promise<void>;
  setCommandPaletteOpen: (open: boolean) => void;
}

function syncThemeAttribute(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

async function persistPatchNonBlocking(patch: SettingsPatch): Promise<void> {
  try {
    const result = await clioBridge.updateSettings(patch);
    if (result.status === 'error') {
      toast.error(t(result.error.user_key), {
        id: 'clio-settings-persist-error',
        duration: 4000,
      });
    }
  } catch {
    toast.error(t('Could not save preferences to disk'), {
      id: 'clio-settings-persist-error',
      duration: 4000,
    });
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  platform: 'windows',
  theme: 'light',
  locale: 'en',
  availableLanguages: getSupportedLocales().map((item) => ({
    code: item.code,
    native_name: item.name,
  })),
  layout: {
    library_open: true,
    sheet_list_open: true,
    inspector_open: false,
    concentration_mode: false,
    previous_panels: null,
  },
  commandPaletteOpen: false,

  hydrateFromBootstrap: async () => {
    const res = await clioBridge.bootstrap();
    if (res.status === 'ok') {
      const { platform, settings, available_languages } = res.data;
      const resolvedLocale = setActiveLocale(settings.ui_language);
      syncThemeAttribute(settings.theme);
      set({
        hydrated: true,
        platform,
        theme: settings.theme,
        locale: resolvedLocale,
        availableLanguages: available_languages,
        layout: settings.layout,
      });
      return;
    }
    syncThemeAttribute('light');
    set({ hydrated: true });
  },

  setTheme: async (theme: ThemeMode) => {
    syncThemeAttribute(theme);
    set({ theme });
    await persistPatchNonBlocking({
      theme,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
    });
  },

  setLocale: async (code: string) => {
    const resolved = setActiveLocale(code);
    set({ locale: resolved });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: resolved,
      layout: null,
      last_workspace_path: null,
    });
  },

  toggleLibrary: async () => {
    const cur = get().layout;
    const next: PanelLayoutState = {
      ...cur,
      library_open: !cur.library_open,
      concentration_mode: false,
    };
    set({ layout: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: next,
      last_workspace_path: null,
    });
  },

  toggleSheetList: async () => {
    const cur = get().layout;
    const next: PanelLayoutState = {
      ...cur,
      sheet_list_open: !cur.sheet_list_open,
      concentration_mode: false,
    };
    set({ layout: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: next,
      last_workspace_path: null,
    });
  },

  toggleInspector: async () => {
    const cur = get().layout;
    const next: PanelLayoutState = {
      ...cur,
      inspector_open: !cur.inspector_open,
      concentration_mode: false,
    };
    set({ layout: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: next,
      last_workspace_path: null,
    });
  },

  toggleConcentrationMode: async () => {
    const cur = get().layout;
    if (!cur.concentration_mode) {
      const next: PanelLayoutState = {
        library_open: false,
        sheet_list_open: false,
        inspector_open: false,
        concentration_mode: true,
        previous_panels: {
          library_open: cur.library_open,
          sheet_list_open: cur.sheet_list_open,
          inspector_open: cur.inspector_open,
        },
      };
      set({ layout: next });
      await persistPatchNonBlocking({
        theme: null,
        ui_language: null,
        layout: next,
        last_workspace_path: null,
      });
      return;
    }

    const prev = cur.previous_panels;
    const anyPrevOpen = Boolean(prev && (prev.library_open || prev.sheet_list_open || prev.inspector_open));
    const next: PanelLayoutState = {
      library_open: anyPrevOpen && prev ? prev.library_open : true,
      sheet_list_open: anyPrevOpen && prev ? prev.sheet_list_open : true,
      inspector_open: anyPrevOpen && prev ? prev.inspector_open : false,
      concentration_mode: false,
      previous_panels: null,
    };
    set({ layout: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: next,
      last_workspace_path: null,
    });
  },

  setCommandPaletteOpen: (open: boolean) => {
    set({ commandPaletteOpen: open });
  },
}));
