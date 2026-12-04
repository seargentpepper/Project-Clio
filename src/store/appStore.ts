import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type EditorSettings,
  type FocusMode,
  type LanguageOption,
  type PageWidth,
  type PanelLayoutState,
  type PlatformKind,
  type SettingsPatch,
  type ThemeMode,
} from '../bridge/clioBridge';
import { getSupportedLocales, setActiveLocale, t } from '../i18n';

const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  page_width: 'regular',
  typewriter_mode: false,
  focus_mode: 'off',
  smart_typography: true,
  vim_mode: false,
};

export const MIN_LIBRARY_WIDTH = 180;
export const MAX_LIBRARY_WIDTH = 360;
export const DEFAULT_LIBRARY_WIDTH = 240;
export const MIN_SHEET_LIST_WIDTH = 220;
export const MAX_SHEET_LIST_WIDTH = 420;
export const DEFAULT_SHEET_LIST_WIDTH = 272;

export function clampLibraryWidth(width: number): number {
  return Math.max(MIN_LIBRARY_WIDTH, Math.min(MAX_LIBRARY_WIDTH, Math.round(width)));
}

export function clampSheetListWidth(width: number): number {
  return Math.max(MIN_SHEET_LIST_WIDTH, Math.min(MAX_SHEET_LIST_WIDTH, Math.round(width)));
}

export interface AppState {
  hydrated: boolean;
  platform: PlatformKind;
  theme: ThemeMode;
  locale: string;
  availableLanguages: LanguageOption[];
  layout: PanelLayoutState;
  editor: EditorSettings;
  uiZoomPct: number;
  editorZoomPct: number;
  recentWorkspaces: string[];
  backupEnabledWorkspaces: string[];
  hideEmptyFolders: boolean;
  commandPaletteOpen: boolean;
  commandPaletteMode: 'all' | 'documents';
  bookshelfOpen: boolean;
  preferencesOpen: boolean;
  quickReferenceOpen: boolean;
  aboutOpen: boolean;
  hydrateFromBootstrap: () => Promise<void>;
  enableBackupForWorkspace: (rootPath: string) => Promise<void>;
  disableBackupForWorkspace: (rootPath: string) => Promise<void>;
  toggleHideEmptyFolders: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setLocale: (code: string) => Promise<void>;
  toggleLibrary: () => Promise<void>;
  toggleSheetList: () => Promise<void>;
  toggleInspector: () => Promise<void>;
  toggleConcentrationMode: () => Promise<void>;
  setLibraryWidth: (width: number, persist?: boolean) => Promise<void>;
  setSheetListWidth: (width: number, persist?: boolean) => Promise<void>;
  setPageWidth: (width: PageWidth) => Promise<void>;
  setFocusMode: (mode: FocusMode) => Promise<void>;
  toggleTypewriterMode: () => Promise<void>;
  toggleSmartTypography: () => Promise<void>;
  toggleVimMode: () => Promise<void>;
  setUiZoomPct: (pct: number) => Promise<void>;
  adjustUiZoom: (delta: number) => Promise<void>;
  resetUiZoom: () => Promise<void>;
  setEditorZoomPct: (pct: number) => Promise<void>;
  adjustEditorZoom: (delta: number) => Promise<void>;
  resetEditorZoom: () => Promise<void>;
  recordRecentWorkspace: (path: string) => void;
  removeRecentWorkspace: (path: string) => Promise<void>;
  setCommandPaletteOpen: (open: boolean) => void;
  openCommandPalette: (mode?: 'all' | 'documents') => void;
  setBookshelfOpen: (open: boolean) => void;
  setPreferencesOpen: (open: boolean) => void;
  setQuickReferenceOpen: (open: boolean) => void;
  setAboutOpen: (open: boolean) => void;
}

function syncThemeAttribute(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

function syncZoomCssVars(uiZoomPct: number, editorZoomPct: number): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--clio-ui-scale', String(uiZoomPct / 100));
    document.documentElement.style.setProperty('--clio-editor-scale', String(editorZoomPct / 100));
    document.documentElement.dataset.uiZoom = String(uiZoomPct);
    document.documentElement.dataset.editorZoom = String(editorZoomPct);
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
    library_width: null,
    sheet_list_width: null,
  },
  editor: { ...DEFAULT_EDITOR_SETTINGS },
  uiZoomPct: 100,
  editorZoomPct: 100,
  recentWorkspaces: [],
  backupEnabledWorkspaces: [],
  hideEmptyFolders: false,
  commandPaletteOpen: false,
  commandPaletteMode: 'all',
  bookshelfOpen: false,
  preferencesOpen: false,
  quickReferenceOpen: false,
  aboutOpen: false,

  hydrateFromBootstrap: async () => {
    const res = await clioBridge.bootstrap();
    if (res.status === 'ok') {
      const { platform, settings, available_languages } = res.data;
      const resolvedLocale = setActiveLocale(settings.ui_language);
      const uiZoomPct = settings.ui_zoom_pct ?? 100;
      const editorZoomPct = settings.editor_zoom_pct ?? 100;
      syncThemeAttribute(settings.theme);
      syncZoomCssVars(uiZoomPct, editorZoomPct);
      set({
        hydrated: true,
        platform,
        theme: settings.theme,
        locale: resolvedLocale,
        availableLanguages: available_languages,
        layout: settings.layout,
        editor: settings.editor ? { ...DEFAULT_EDITOR_SETTINGS, ...settings.editor } : { ...DEFAULT_EDITOR_SETTINGS },
        uiZoomPct,
        editorZoomPct,
        recentWorkspaces: settings.recent_workspaces ?? [],
        backupEnabledWorkspaces: settings.backup_enabled_workspaces ?? [],
        hideEmptyFolders: settings.hide_empty_folders ?? false,
      });
      return;
    }
    syncThemeAttribute('light');
    syncZoomCssVars(100, 100);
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
      editor: null,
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
      editor: null,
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
      editor: null,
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
      editor: null,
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
      editor: null,
    });
  },

  toggleConcentrationMode: async () => {
    const cur = get().layout;
    if (!cur.concentration_mode) {
      const next: PanelLayoutState = {
        ...cur,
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
        editor: null,
      });
      return;
    }

    const prev = cur.previous_panels;
    const anyPrevOpen = Boolean(prev && (prev.library_open || prev.sheet_list_open || prev.inspector_open));
    const next: PanelLayoutState = {
      ...cur,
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
      editor: null,
    });
  },

  setLibraryWidth: async (width: number, persist = true) => {
    const clamped = clampLibraryWidth(width);
    const cur = get().layout;
    const next: PanelLayoutState = { ...cur, library_width: clamped };
    set({ layout: next });
    if (persist) {
      await persistPatchNonBlocking({
        theme: null,
        ui_language: null,
        layout: next,
        last_workspace_path: null,
        editor: null,
      });
    }
  },

  setSheetListWidth: async (width: number, persist = true) => {
    const clamped = clampSheetListWidth(width);
    const cur = get().layout;
    const next: PanelLayoutState = { ...cur, sheet_list_width: clamped };
    set({ layout: next });
    if (persist) {
      await persistPatchNonBlocking({
        theme: null,
        ui_language: null,
        layout: next,
        last_workspace_path: null,
        editor: null,
      });
    }
  },

  setPageWidth: async (width: PageWidth) => {
    const next: EditorSettings = { ...get().editor, page_width: width };
    set({ editor: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: next,
    });
  },

  setFocusMode: async (mode: FocusMode) => {
    const next: EditorSettings = { ...get().editor, focus_mode: mode };
    set({ editor: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: next,
    });
  },

  toggleTypewriterMode: async () => {
    const cur = get().editor;
    const next: EditorSettings = { ...cur, typewriter_mode: !cur.typewriter_mode };
    set({ editor: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: next,
    });
  },

  toggleSmartTypography: async () => {
    const cur = get().editor;
    const next: EditorSettings = { ...cur, smart_typography: !cur.smart_typography };
    set({ editor: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: next,
    });
  },

  toggleVimMode: async () => {
    const cur = get().editor;
    const next: EditorSettings = { ...cur, vim_mode: !cur.vim_mode };
    set({ editor: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: next,
    });
  },

  setUiZoomPct: async (pct: number) => {
    const clamped = Math.max(85, Math.min(135, Math.round(pct)));
    syncZoomCssVars(clamped, get().editorZoomPct);
    set({ uiZoomPct: clamped });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: null,
      ui_zoom_pct: clamped,
    });
  },

  adjustUiZoom: async (delta: number) => {
    await get().setUiZoomPct(get().uiZoomPct + delta);
  },

  resetUiZoom: async () => {
    await get().setUiZoomPct(100);
  },

  setEditorZoomPct: async (pct: number) => {
    const clamped = Math.max(75, Math.min(180, Math.round(pct)));
    syncZoomCssVars(get().uiZoomPct, clamped);
    set({ editorZoomPct: clamped });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: null,
      editor_zoom_pct: clamped,
    });
  },

  adjustEditorZoom: async (delta: number) => {
    await get().setEditorZoomPct(get().editorZoomPct + delta);
  },

  resetEditorZoom: async () => {
    await get().setEditorZoomPct(100);
  },

  recordRecentWorkspace: (path: string) => {
    const cur = get().recentWorkspaces.filter((p) => p !== path);
    set({ recentWorkspaces: [path, ...cur].slice(0, 10) });
  },

  removeRecentWorkspace: async (path: string) => {
    const next = get().recentWorkspaces.filter((p) => p !== path);
    set({ recentWorkspaces: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      recent_workspaces: next,
      editor: null,
    });
  },

  setCommandPaletteOpen: (open: boolean) => {
    set({
      commandPaletteOpen: open,
      ...(open ? {} : { commandPaletteMode: 'all' as const }),
    });
  },

  openCommandPalette: (mode = 'all') => {
    set({ commandPaletteOpen: true, commandPaletteMode: mode });
  },

  setBookshelfOpen: (open: boolean) => {
    set({ bookshelfOpen: open });
  },

  setPreferencesOpen: (open: boolean) => {
    set({ preferencesOpen: open });
  },

  setQuickReferenceOpen: (open: boolean) => {
    set({ quickReferenceOpen: open });
  },

  setAboutOpen: (open: boolean) => {
    set({ aboutOpen: open });
  },

  enableBackupForWorkspace: async (rootPath: string) => {
    const clean = rootPath.trim();
    if (!clean) return;
    const prev = get().backupEnabledWorkspaces;
    const next = prev.includes(clean) ? prev : [...prev, clean];
    set({ backupEnabledWorkspaces: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: null,
      backup_enabled_workspaces: next,
    });
  },

  disableBackupForWorkspace: async (rootPath: string) => {
    const next = get().backupEnabledWorkspaces.filter((p) => p !== rootPath);
    set({ backupEnabledWorkspaces: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: null,
      backup_enabled_workspaces: next,
    });
  },

  toggleHideEmptyFolders: async () => {
    const next = !get().hideEmptyFolders;
    set({ hideEmptyFolders: next });
    await persistPatchNonBlocking({
      theme: null,
      ui_language: null,
      layout: null,
      last_workspace_path: null,
      editor: null,
      hide_empty_folders: next,
    });
  },
}));
