import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { vimModeExtension } from '../editor/extensions/searchAndVim';

describe('T-209 / REQ-206: Optional Vim mode via Compartment', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('toggles Vim mode dynamically via Compartment without destroying EditorView', () => {
    const vimComp = new Compartment();
    const parent = document.createElement('div');
    document.body.appendChild(parent);

    view = new EditorView({
      state: EditorState.create({
        doc: 'Hola mundo',
        selection: { anchor: 0 },
        extensions: [vimComp.of(vimModeExtension(false))],
      }),
      parent,
    });

    expect(view.dom.classList.contains('cm-vim-enabled')).toBe(false);

    view.dispatch({
      effects: vimComp.reconfigure(vimModeExtension(true)),
    });
    expect(view.dom.classList.contains('cm-vim-enabled')).toBe(true);
    expect(view.state.doc.toString()).toBe('Hola mundo');

    view.dispatch({
      effects: vimComp.reconfigure(vimModeExtension(false)),
    });
    expect(view.dom.classList.contains('cm-vim-enabled')).toBe(false);

    parent.remove();
  });
});
