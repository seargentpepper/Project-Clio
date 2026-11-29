import { history, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import {
  applySmartInputForTest,
  smartTypographyExtension,
} from '../editor/extensions/smartTypography';

describe('T-207 / REQ-204: Smart typography and LitRPG fenced blocks', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  function createView(doc: string, locale = 'es', enabled = true): EditorView {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    view = new EditorView({
      state: EditorState.create({
        doc,
        selection: { anchor: doc.length },
        extensions: [history(), smartTypographyExtension({ enabled, locale })],
      }),
      parent,
    });
    return view;
  }

  it('converts -- to em dash, ... to ellipsis, language quotes, and reverses cleanly with undo', () => {
    const v = createView('Hola -', 'es', true);
    expect(applySmartInputForTest(v, 6, 6, '-')).toBe(true);
    expect(v.state.doc.toString()).toBe('Hola —');

    // Undo reverts cleanly
    undo(v);
    expect(v.state.doc.toString()).toBe('Hola -');

    // German uses en dash on -- and em dash on third -
    v.destroy();
    const vDe = createView('Hallo -', 'de', true);
    expect(applySmartInputForTest(vDe, 7, 7, '-')).toBe(true);
    expect(vDe.state.doc.toString()).toBe('Hallo –');
    expect(applySmartInputForTest(vDe, 7, 7, '-')).toBe(true);
    expect(vDe.state.doc.toString()).toBe('Hallo —');

    // Ellipsis
    vDe.destroy();
    const vEll = createView('Espera..', 'es', true);
    expect(applySmartInputForTest(vEll, 8, 8, '.')).toBe(true);
    expect(vEll.state.doc.toString()).toBe('Espera…');

    // Smart quotes by locale (en vs de)
    vEll.destroy();
    const vEn = createView('', 'en', true);
    expect(applySmartInputForTest(vEn, 0, 0, '"')).toBe(true);
    expect(vEn.state.doc.toString()).toBe('“');

    vEn.destroy();
    const vDeQ = createView('', 'de', true);
    expect(applySmartInputForTest(vDeQ, 0, 0, '"')).toBe(true);
    expect(vDeQ.state.doc.toString()).toBe('„');
  });

  it('converts [[ at start of line into standard fenced Markdown block and ignores paste/IME', () => {
    const v = createView('[', 'es', true);
    expect(applySmartInputForTest(v, 1, 1, '[')).toBe(true);
    expect(v.state.doc.toString()).toBe('```\n\n```');

    // Multi-char paste is never intercepted
    v.destroy();
    const vPaste = createView('', 'es', true);
    expect(applySmartInputForTest(vPaste, 0, 0, 'hola -- mundo')).toBe(false);
  });
});
