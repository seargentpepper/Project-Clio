import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bindGlobalShortcuts } from '../lib/shortcuts';
import {
  formatShortcut,
  getShortcutsByCategory,
  SHORTCUTS_CATALOG,
  type ShortcutId,
} from '../lib/shortcutsCatalog';
import { useAppStore } from '../store/appStore';

describe('T-901 shortcutsCatalog & bindGlobalShortcuts', () => {
  beforeEach(() => {
    useAppStore.setState({
      platform: 'windows',
      preferencesOpen: false,
      quickReferenceOpen: false,
      aboutOpen: false,
      commandPaletteOpen: false,
      commandPaletteMode: 'all',
    });
  });

  it('formats all registered shortcuts consistently for windows and macos', () => {
    const requiredIds: ShortcutId[] = [
      'preferences',
      'quick_reference',
      'open_quick',
      'command_palette',
      'quick_export',
      'toggle_library',
      'toggle_sheet_list',
      'toggle_concentration',
      'toggle_inspector',
      'toggle_split_view',
      'save',
      'save_snapshot',
      'split_sheet',
      'spellcheck',
      'new_sheet',
      'new_folder',
      'undo',
      'redo',
      'find_in_sheet',
      'editor_zoom_in',
      'editor_zoom_out',
      'editor_zoom_reset',
    ];

    for (const id of requiredIds) {
      expect(SHORTCUTS_CATALOG[id]).toBeDefined();
      const winLabel = formatShortcut(id, 'windows');
      const macLabel = formatShortcut(id, 'macos');
      expect(winLabel.length).toBeGreaterThan(0);
      expect(macLabel.length).toBeGreaterThan(0);
      if (winLabel.includes('Ctrl+')) {
        expect(macLabel).toContain('Cmd+');
      }
    }
    expect(getShortcutsByCategory().length).toBeGreaterThanOrEqual(4);
  });

  it('triggers Ctrl+, (Preferences), F1 (Quick Reference), and Ctrl+O (Quick Open documents)', () => {
    const unbind = bindGlobalShortcuts();
    try {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: ',', code: 'Comma', ctrlKey: true, cancelable: true }),
      );
      expect(useAppStore.getState().preferencesOpen).toBe(true);

      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F1', code: 'F1', cancelable: true }),
      );
      expect(useAppStore.getState().quickReferenceOpen).toBe(true);

      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'o', code: 'KeyO', ctrlKey: true, cancelable: true }),
      );
      expect(useAppStore.getState().commandPaletteOpen).toBe(true);
      expect(useAppStore.getState().commandPaletteMode).toBe('documents');

      useAppStore.getState().setCommandPaletteOpen(false);
      expect(useAppStore.getState().commandPaletteMode).toBe('all');
    } finally {
      unbind();
    }
  });

  it('does not intercept or preventDefault OS editing shortcuts inside an editable field', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const unbind = bindGlobalShortcuts();
    try {
      const osKeys = ['c', 'v', 'x', 'a', 'z', 'y', 'f'];
      for (const k of osKeys) {
        const evt = new KeyboardEvent('keydown', {
          key: k,
          code: `Key${k.toUpperCase()}`,
          ctrlKey: true,
          cancelable: true,
          bubbles: true,
        });
        const spy = vi.spyOn(evt, 'preventDefault');
        input.dispatchEvent(evt);
        expect(spy).not.toHaveBeenCalled();
      }
    } finally {
      unbind();
      input.remove();
    }
  });
});
