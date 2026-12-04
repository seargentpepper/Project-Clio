import { triggerSplitAtCursor } from '../editor/splitAction';
import { t } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useExportStore } from '../store/exportStore';
import { useGlueStore } from '../store/glueStore';
import { useInspectorStore } from '../store/inspectorStore';
import { useSpellStore } from '../store/spellStore';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

/**
 * Ported from NEO's battle-tested international keyboard helper:
 * prefers the Latin character typed (for Dvorak, AZERTY, BÉPO),
 * falling back to the physical US key position for non-Latin scripts (Cyrillic, Greek).
 */
export function keyLetter(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (typeof e.key === 'string' && e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
    return e.key.toLowerCase();
  }
  if (typeof e.code === 'string' && /^Key[A-Z]$/.test(e.code)) {
    return e.code.slice(3).toLowerCase();
  }
  return '';
}

function keyDigit(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (typeof e.key === 'string' && /^[1-9]$/.test(e.key)) {
    return e.key;
  }
  if (typeof e.code === 'string' && /^Digit[1-9]$/.test(e.code)) {
    return e.code.slice(5);
  }
  return '';
}

export function bindGlobalShortcuts(): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    // F1: Quick Reference modal
    if (event.key === 'F1' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      const state = useAppStore.getState();
      state.setQuickReferenceOpen(!state.quickReferenceOpen);
      return;
    }

    // F7: On-demand spellcheck pass (zero red squiggles while writing)
    if (event.key === 'F7' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      void useSpellStore.getState().runSpellCheck();
      return;
    }

    const hasPrimaryMod = event.ctrlKey || event.metaKey;
    if (!hasPrimaryMod || event.altKey) return;

    // Ctrl/Cmd+, : Open or toggle Preferences modal
    if (!event.shiftKey && (event.key === ',' || event.code === 'Comma')) {
      event.preventDefault();
      const state = useAppStore.getState();
      state.setPreferencesOpen(!state.preferencesOpen);
      return;
    }

    // Independent editor zoom shortcuts: Ctrl/Cmd++, Ctrl/Cmd+-, Ctrl/Cmd+0
    if (event.key === '+' || event.key === '=' || event.code === 'Equal' || event.code === 'NumpadAdd') {
      event.preventDefault();
      void useAppStore.getState().adjustEditorZoom(10);
      return;
    }
    if (event.key === '-' || event.code === 'Minus' || event.code === 'NumpadSubtract') {
      event.preventDefault();
      void useAppStore.getState().adjustEditorZoom(-10);
      return;
    }
    if (!event.shiftKey && (event.key === '0' || event.code === 'Digit0' || event.code === 'Numpad0')) {
      event.preventDefault();
      void useAppStore.getState().resetEditorZoom();
      return;
    }

    const digit = keyDigit(event);
    if (!event.shiftKey) {
      if (digit === '1') {
        event.preventDefault();
        void useAppStore.getState().toggleLibrary();
        return;
      }
      if (digit === '2') {
        event.preventDefault();
        void useAppStore.getState().toggleSheetList();
        return;
      }
      if (digit === '3') {
        event.preventDefault();
        void useAppStore.getState().toggleConcentrationMode();
        return;
      }
      if (digit === '4') {
        event.preventDefault();
        void useAppStore.getState().toggleInspector();
        return;
      }
      if (digit === '6') {
        event.preventDefault();
        const exportState = useExportStore.getState();
        if (exportState.open) {
          exportState.closeExport();
        } else {
          void exportState.openExport();
        }
        return;
      }
    }

    if (!event.shiftKey && (event.key === '\\' || event.code === 'Backslash')) {
      event.preventDefault();
      void useWorkbenchViewStore.getState().toggleSplitView();
      return;
    }

    const letter = keyLetter(event);
    if (letter === 'n' && !event.shiftKey) {
      const ws = useWorkspaceStore.getState();
      if (ws.mountedRoots.length > 0 || ws.snapshot) {
        event.preventDefault();
        const targetFolder =
          ws.selectedFolderRelPath ??
          (ws.mountedRoots[0]?.root_id ? `root::${ws.mountedRoots[0].root_id}::` : '');
        void ws.createSheet(targetFolder, t('Untitled Sheet'));
      }
      return;
    }
    if (letter === 'o' && !event.shiftKey) {
      event.preventDefault();
      useAppStore.getState().openCommandPalette('documents');
      return;
    }
    if (letter === 'k' && event.shiftKey) {
      event.preventDefault();
      const rel = useEditorStore.getState().relPath;
      if (rel) {
        void useInspectorStore.getState().takeManualSnapshot(rel);
      }
      return;
    }
    if (letter === 'k' && !event.shiftKey) {
      event.preventDefault();
      const state = useAppStore.getState();
      state.setCommandPaletteOpen(!state.commandPaletteOpen);
      return;
    }
    if (letter === 's' && event.shiftKey) {
      event.preventDefault();
      void triggerSplitAtCursor();
      return;
    }
    if (letter === 's' && !event.shiftKey) {
      event.preventDefault();
      void useEditorStore.getState().flushActiveSheet();
      void useGlueStore.getState().flushAllDirty();
      void useWorkbenchViewStore.getState().flushSecondarySheet();
    }
  };

  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}
