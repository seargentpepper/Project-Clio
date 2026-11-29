import { openSearchPanel, replaceAll, SearchQuery, setSearchQuery } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { searchExtension } from '../editor/extensions/searchAndVim';

describe('T-209 / REQ-207: In-sheet Search and Replace', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('opens search panel, replaces matches cleanly, and leaves zero visual artifacts in doc', () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);

    view = new EditorView({
      state: EditorState.create({
        doc: 'El alba llegó pronto. Otro alba brilló.',
        extensions: [searchExtension()],
      }),
      parent,
    });

    expect(openSearchPanel(view)).toBe(true);
    expect(view.dom.querySelector('.cm-search')).not.toBeNull();

    view.dispatch({
      effects: setSearchQuery.of(new SearchQuery({ search: 'alba', replace: 'aurora' })),
    });
    expect(replaceAll(view)).toBe(true);
    expect(view.state.doc.toString()).toBe('El aurora llegó pronto. Otro aurora brilló.');

    parent.remove();
  });
});
