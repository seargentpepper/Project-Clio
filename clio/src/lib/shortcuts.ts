import { triggerSplitAtCursor } from '../editor/splitAction';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useGlueStore } from '../store/glueStore';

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
    const hasPrimaryMod = event.ctrlKey || event.metaKey;
    if (!hasPrimaryMod || event.altKey) return;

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
    }

    const letter = keyLetter(event);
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
    }
  };

  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}
