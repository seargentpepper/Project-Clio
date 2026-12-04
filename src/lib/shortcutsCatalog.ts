import type { PlatformKind } from '../bridge/clioBridge';

export type ShortcutCategory = 'file' | 'edit' | 'markup' | 'view' | 'project' | 'help';

export type ShortcutId =
  | 'new_sheet'
  | 'new_folder'
  | 'open_quick'
  | 'save'
  | 'save_snapshot'
  | 'quick_export'
  | 'preferences'
  | 'undo'
  | 'redo'
  | 'find_in_sheet'
  | 'split_sheet'
  | 'spellcheck'
  | 'toggle_library'
  | 'toggle_sheet_list'
  | 'toggle_concentration'
  | 'toggle_inspector'
  | 'toggle_split_view'
  | 'editor_zoom_in'
  | 'editor_zoom_out'
  | 'editor_zoom_reset'
  | 'command_palette'
  | 'quick_reference';

export interface ShortcutEntry {
  id: ShortcutId;
  category: ShortcutCategory;
  labelKey: string;
  winLinux: string;
  mac: string;
  scope: 'global' | 'editor-safe';
}

export const SHORTCUTS_CATALOG: Record<ShortcutId, ShortcutEntry> = {
  new_sheet: {
    id: 'new_sheet',
    category: 'file',
    labelKey: 'New Sheet',
    winLinux: 'Ctrl+N',
    mac: 'Cmd+N',
    scope: 'global',
  },
  new_folder: {
    id: 'new_folder',
    category: 'file',
    labelKey: 'New Folder',
    winLinux: 'Ctrl+Shift+N',
    mac: 'Cmd+Shift+N',
    scope: 'global',
  },
  open_quick: {
    id: 'open_quick',
    category: 'file',
    labelKey: 'Quick Open…',
    winLinux: 'Ctrl+O',
    mac: 'Cmd+O',
    scope: 'global',
  },
  save: {
    id: 'save',
    category: 'file',
    labelKey: 'Save',
    winLinux: 'Ctrl+S',
    mac: 'Cmd+S',
    scope: 'global',
  },
  save_snapshot: {
    id: 'save_snapshot',
    category: 'file',
    labelKey: 'Save Version',
    winLinux: 'Ctrl+Shift+K',
    mac: 'Cmd+Shift+K',
    scope: 'global',
  },
  quick_export: {
    id: 'quick_export',
    category: 'file',
    labelKey: 'Quick Export',
    winLinux: 'Ctrl+6',
    mac: 'Cmd+6',
    scope: 'global',
  },
  preferences: {
    id: 'preferences',
    category: 'file',
    labelKey: 'Preferences…',
    winLinux: 'Ctrl+,',
    mac: 'Cmd+,',
    scope: 'global',
  },
  undo: {
    id: 'undo',
    category: 'edit',
    labelKey: 'Undo',
    winLinux: 'Ctrl+Z',
    mac: 'Cmd+Z',
    scope: 'editor-safe',
  },
  redo: {
    id: 'redo',
    category: 'edit',
    labelKey: 'Redo',
    winLinux: 'Ctrl+Y',
    mac: 'Cmd+Shift+Z',
    scope: 'editor-safe',
  },
  find_in_sheet: {
    id: 'find_in_sheet',
    category: 'edit',
    labelKey: 'Find in Sheet…',
    winLinux: 'Ctrl+F',
    mac: 'Cmd+F',
    scope: 'editor-safe',
  },
  split_sheet: {
    id: 'split_sheet',
    category: 'edit',
    labelKey: 'Split sheet at cursor',
    winLinux: 'Ctrl+Shift+S',
    mac: 'Cmd+Shift+S',
    scope: 'global',
  },
  spellcheck: {
    id: 'spellcheck',
    category: 'edit',
    labelKey: 'Check Spelling',
    winLinux: 'F7',
    mac: 'F7',
    scope: 'global',
  },
  toggle_library: {
    id: 'toggle_library',
    category: 'view',
    labelKey: 'Toggle Library',
    winLinux: 'Ctrl+1',
    mac: 'Cmd+1',
    scope: 'global',
  },
  toggle_sheet_list: {
    id: 'toggle_sheet_list',
    category: 'view',
    labelKey: 'Toggle Sheet List',
    winLinux: 'Ctrl+2',
    mac: 'Cmd+2',
    scope: 'global',
  },
  toggle_concentration: {
    id: 'toggle_concentration',
    category: 'view',
    labelKey: 'Toggle Concentration Mode',
    winLinux: 'Ctrl+3',
    mac: 'Cmd+3',
    scope: 'global',
  },
  toggle_inspector: {
    id: 'toggle_inspector',
    category: 'view',
    labelKey: 'Toggle Inspector',
    winLinux: 'Ctrl+4',
    mac: 'Cmd+4',
    scope: 'global',
  },
  toggle_split_view: {
    id: 'toggle_split_view',
    category: 'view',
    labelKey: 'Toggle Split View',
    winLinux: 'Ctrl+\\',
    mac: 'Cmd+\\',
    scope: 'global',
  },
  editor_zoom_in: {
    id: 'editor_zoom_in',
    category: 'view',
    labelKey: 'Editor Zoom In',
    winLinux: 'Ctrl++',
    mac: 'Cmd++',
    scope: 'global',
  },
  editor_zoom_out: {
    id: 'editor_zoom_out',
    category: 'view',
    labelKey: 'Editor Zoom Out',
    winLinux: 'Ctrl+-',
    mac: 'Cmd+-',
    scope: 'global',
  },
  editor_zoom_reset: {
    id: 'editor_zoom_reset',
    category: 'view',
    labelKey: 'Reset Editor Zoom',
    winLinux: 'Ctrl+0',
    mac: 'Cmd+0',
    scope: 'global',
  },
  command_palette: {
    id: 'command_palette',
    category: 'project',
    labelKey: 'Command Palette',
    winLinux: 'Ctrl+K',
    mac: 'Cmd+K',
    scope: 'global',
  },
  quick_reference: {
    id: 'quick_reference',
    category: 'help',
    labelKey: 'Quick Reference',
    winLinux: 'F1',
    mac: 'F1',
    scope: 'global',
  },
};

export function formatShortcut(id: ShortcutId, platform: PlatformKind = 'windows'): string {
  const entry = SHORTCUTS_CATALOG[id];
  return platform === 'macos' ? entry.mac : entry.winLinux;
}

export function getShortcutsByCategory(): Array<{
  category: ShortcutCategory;
  entries: ShortcutEntry[];
}> {
  const order: ShortcutCategory[] = ['file', 'edit', 'view', 'project', 'help'];
  const all = Object.values(SHORTCUTS_CATALOG);
  return order
    .map((category) => ({
      category,
      entries: all.filter((item) => item.category === category),
    }))
    .filter((group) => group.entries.length > 0);
}
