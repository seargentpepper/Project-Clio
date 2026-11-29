import { markdown } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { markdownXlExtension } from '../editor/extensions/markdownXl';

describe('T-206 / REQ-203: Markdown XL hybrid decorations', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('decorates headings, mutes syntax off active line, reveals syntax on cursor, and never mutates doc text', () => {
    const source = [
      '# Título Principal',
      '',
      'Un texto con *cursiva*, **negrita**, ~~tachado~~, %%comentario%%, {++nota++}, [^1] y [@autor2025].',
      '',
      '```',
      'HP: 100 / 100',
      '```',
    ].join('\n');

    const parent = document.createElement('div');
    document.body.appendChild(parent);

    // Put cursor on line 1 (pos 0) so line 3 is inactive
    view = new EditorView({
      state: EditorState.create({
        doc: source,
        selection: { anchor: 0 },
        extensions: [markdown(), markdownXlExtension()],
      }),
      parent,
    });

    expect(view.dom.querySelector('.cm-mdxl-h1')).not.toBeNull();
    expect(view.dom.querySelector('.cm-mdxl-comment')).not.toBeNull();
    expect(view.dom.querySelector('.cm-mdxl-note')).not.toBeNull();
    expect(view.dom.querySelector('.cm-mdxl-footnote')).not.toBeNull();
    expect(view.dom.querySelector('.cm-mdxl-citation')).not.toBeNull();
    expect(view.dom.querySelector('.cm-mdxl-litrpg-line')).not.toBeNull();

    const mutedBefore = view.dom.querySelectorAll('.cm-mdxl-syntax-muted').length;
    expect(mutedBefore).toBeGreaterThan(0);

    // Move cursor onto line 3 where *cursiva* lives
    const line3 = view.state.doc.line(3);
    view.dispatch({ selection: { anchor: line3.from + 15 } });

    const line3Dom = view.dom.querySelectorAll('.cm-line')[2];
    expect(line3Dom?.querySelector('.cm-mdxl-syntax-muted')).toBeNull();

    // Document bytes remain 100% pure Markdown
    expect(view.state.doc.toString()).toBe(source);

    parent.remove();
  });
});
