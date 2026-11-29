import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import {
  focusModeExtension,
  typewriterModeExtension,
} from '../editor/extensions/typewriterFocus';

describe('T-208 / REQ-205: Typewriter scrolling and Focus Mode (off / paragraph / sentence)', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('applies focus dimming for paragraph and sentence modes and configures typewriter without recreating view', () => {
    const focusComp = new Compartment();
    const twComp = new Compartment();
    const doc = 'Primera oración. Segunda oración.\n\nSegundo párrafo completo.';
    const parent = document.createElement('div');
    document.body.appendChild(parent);

    view = new EditorView({
      state: EditorState.create({
        doc,
        selection: { anchor: 3 },
        extensions: [
          focusComp.of(focusModeExtension('off')),
          twComp.of(typewriterModeExtension(false)),
        ],
      }),
      parent,
    });

    expect(view.dom.querySelectorAll('.cm-focus-dim').length).toBe(0);

    // Switch to paragraph focus mode
    view.dispatch({
      effects: focusComp.reconfigure(focusModeExtension('paragraph')),
    });
    expect(view.dom.querySelectorAll('.cm-focus-dim').length).toBeGreaterThan(0);

    // Switch to sentence focus mode (should dim "Segunda oración." inside paragraph 1 too)
    view.dispatch({
      effects: focusComp.reconfigure(focusModeExtension('sentence')),
    });
    const sentenceDimmed = Array.from(view.dom.querySelectorAll('.cm-focus-dim'))
      .map((el) => el.textContent ?? '')
      .join(' ');
    expect(sentenceDimmed).toContain('Segunda oración.');

    // Enable typewriter mode dynamically
    view.dispatch({
      effects: twComp.reconfigure(typewriterModeExtension(true)),
    });
    expect(view.dom.classList.contains('cm-typewriter-active')).toBe(true);

    parent.remove();
  });
});
