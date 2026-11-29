import { type Extension, RangeSetBuilder } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import type { FocusMode } from '../../bridge/clioBridge';

function findSentenceBounds(text: string, offsetInLine: number): [number, number] {
  const clamped = Math.max(0, Math.min(offsetInLine, text.length));
  let start = 0;
  for (let i = clamped - 1; i >= 0; i--) {
    if (/[.!?…]/.test(text[i]) && (i + 1 >= text.length || /\s/.test(text[i + 1]))) {
      start = i + 1;
      while (start < text.length && /\s/.test(text[start])) start++;
      break;
    }
  }

  let end = text.length;
  for (let i = clamped; i < text.length; i++) {
    if (/[.!?…]/.test(text[i])) {
      end = i + 1;
      break;
    }
  }
  return [start, Math.max(start, end)];
}

function buildFocusDecorations(view: EditorView, mode: FocusMode): DecorationSet {
  if (mode === 'off') return Decoration.none;

  const builder = new RangeSetBuilder<Decoration>();
  const { doc, selection } = view.state;
  const activeHead = selection.main.head;
  const activeLine = doc.lineAt(activeHead);

  for (const { from, to } of view.visibleRanges) {
    const startLine = doc.lineAt(from).number;
    const endLine = doc.lineAt(to).number;

    for (let ln = startLine; ln <= endLine; ln++) {
      const line = doc.line(ln);
      if (line.number !== activeLine.number) {
        builder.add(line.from, line.from, Decoration.line({ class: 'cm-focus-dim' }));
      } else if (mode === 'sentence' && line.length > 0) {
        const offset = activeHead - line.from;
        const [sentStart, sentEnd] = findSentenceBounds(line.text, offset);
        if (sentStart > 0) {
          builder.add(
            line.from,
            line.from + sentStart,
            Decoration.mark({ class: 'cm-focus-dim' }),
          );
        }
        if (sentEnd < line.length) {
          builder.add(
            line.from + sentEnd,
            line.to,
            Decoration.mark({ class: 'cm-focus-dim' }),
          );
        }
      }
    }
  }

  return builder.finish();
}

export function focusModeExtension(mode: FocusMode): Extension {
  if (mode === 'off') return [];
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = buildFocusDecorations(view, mode);
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.selectionSet || update.viewportChanged) {
          this.decorations = buildFocusDecorations(update.view, mode);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    },
  );
}

export function typewriterModeExtension(enabled: boolean): Extension {
  if (!enabled) return [];
  return [
    EditorView.editorAttributes.of({ class: 'cm-typewriter-active' }),
    EditorView.scrollMargins.of((view) => {
      const half = Math.floor((view.dom.clientHeight || 400) * 0.42);
      return { top: half, bottom: half };
    }),
    ViewPlugin.fromClass(
      class {
        update(update: ViewUpdate) {
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            update.view.dispatch({
              effects: EditorView.scrollIntoView(head, { y: 'center' }),
            });
          }
        }
      },
    ),
  ];
}
