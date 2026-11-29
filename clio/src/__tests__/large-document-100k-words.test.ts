import { markdown } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { markdownXlExtension } from '../editor/extensions/markdownXl';
import { smartTypographyExtension } from '../editor/extensions/smartTypography';
import { focusModeExtension } from '../editor/extensions/typewriterFocus';
import { countWordsFast } from '../store/editorStore';

describe('T-213 / REQ-214: 100,000-word manuscript fluidity', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('loads and edits a 100,000-word Markdown document fluidly without freezing', () => {
    // 20 words per sentence * 5 sentences = 100 words per paragraph * 1,000 paragraphs = 100,000 words
    const sentence =
      'La lluvia golpeaba suavemente las ventanas del tren nocturno mientras el escritor revisaba cada frase de su extensa novela moderna.';
    const paragraph = `${sentence} ${sentence} ${sentence} ${sentence} ${sentence}`;
    const chunks: string[] = [];
    for (let i = 0; i < 1000; i++) {
      if (i % 50 === 0) {
        chunks.push(`# Capítulo ${i / 50 + 1}`);
      }
      chunks.push(paragraph);
    }
    const largeDoc = chunks.join('\n\n');
    expect(countWordsFast(largeDoc)).toBeGreaterThanOrEqual(100_000);

    const parent = document.createElement('div');
    document.body.appendChild(parent);

    const tLoadStart = performance.now();
    view = new EditorView({
      state: EditorState.create({
        doc: largeDoc,
        extensions: [
          markdown(),
          markdownXlExtension(),
          smartTypographyExtension({ enabled: true, locale: 'es' }),
          focusModeExtension('paragraph'),
        ],
      }),
      parent,
    });
    const loadElapsedMs = performance.now() - tLoadStart;

    const midPos = Math.floor(view.state.doc.length / 2);
    const tEditStart = performance.now();
    view.dispatch({
      changes: { from: midPos, to: midPos, insert: ' [edición fluida] ' },
      selection: { anchor: midPos + 18 },
    });
    const editElapsedMs = performance.now() - tEditStart;

    expect(view.state.doc.sliceString(midPos, midPos + 18)).toBe(' [edición fluida] ');
    expect(loadElapsedMs).toBeLessThan(2000);
    expect(editElapsedMs).toBeLessThan(250);

    parent.remove();
  });
});
