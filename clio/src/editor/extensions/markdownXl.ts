import { syntaxTree } from '@codemirror/language';
import { type Extension, RangeSetBuilder } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';

interface PendingDeco {
  from: number;
  to: number;
  deco: Decoration;
  isLine?: boolean;
}

const EXTENDED_PATTERNS: Array<{ regex: RegExp; className: string; delimLen: number }> = [
  { regex: /%%[^%\n]+%%/g, className: 'cm-mdxl-comment', delimLen: 2 },
  { regex: /\{\+\+[^}\n]+\+\+\}/g, className: 'cm-mdxl-note', delimLen: 3 },
  { regex: /\[\^[^\]\n]+\]/g, className: 'cm-mdxl-footnote', delimLen: 0 },
  { regex: /\[@[^\]\n]+\]/g, className: 'cm-mdxl-citation', delimLen: 0 },
];

const HEADING_MAP: Record<string, string> = {
  ATXHeading1: 'cm-mdxl-h1',
  ATXHeading2: 'cm-mdxl-h2',
  ATXHeading3: 'cm-mdxl-h3',
  ATXHeading4: 'cm-mdxl-h4',
  ATXHeading5: 'cm-mdxl-h5',
  ATXHeading6: 'cm-mdxl-h6',
};

const SYNTAX_MARK_NODES = new Set([
  'HeaderMark',
  'EmphasisMark',
  'QuoteMark',
  'StrikethroughMark',
]);

function isRangeIntersectingSelection(view: EditorView, from: number, to: number): boolean {
  const { doc, selection } = view.state;
  const lineStart = doc.lineAt(from).from;
  const lineEnd = doc.lineAt(Math.max(from, to)).to;
  for (const range of selection.ranges) {
    if (range.from <= lineEnd && range.to >= lineStart) {
      return true;
    }
  }
  return false;
}

function buildMarkdownXlDecorations(view: EditorView): DecorationSet {
  const pending: PendingDeco[] = [];
  const tree = syntaxTree(view.state);
  const { doc } = view.state;
  const decoratedLines = new Set<string>();

  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter(node) {
        const headingClass = HEADING_MAP[node.name];
        if (headingClass) {
          const line = doc.lineAt(node.from);
          const key = `${line.from}:${headingClass}`;
          if (!decoratedLines.has(key)) {
            decoratedLines.add(key);
            pending.push({
              from: line.from,
              to: line.from,
              deco: Decoration.line({ class: headingClass }),
              isLine: true,
            });
          }
          return;
        }

        if (node.name === 'FencedCode') {
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            const key = `${line.from}:litrpg`;
            if (!decoratedLines.has(key)) {
              decoratedLines.add(key);
              pending.push({
                from: line.from,
                to: line.from,
                deco: Decoration.line({ class: 'cm-mdxl-litrpg-line' }),
                isLine: true,
              });
            }
          }
          return;
        }

        if (node.name === 'Emphasis') {
          pending.push({
            from: node.from,
            to: node.to,
            deco: Decoration.mark({ class: 'cm-mdxl-em' }),
          });
          return;
        }

        if (node.name === 'StrongEmphasis') {
          pending.push({
            from: node.from,
            to: node.to,
            deco: Decoration.mark({ class: 'cm-mdxl-strong' }),
          });
          return;
        }

        if (node.name === 'Strikethrough') {
          pending.push({
            from: node.from,
            to: node.to,
            deco: Decoration.mark({ class: 'cm-mdxl-strike' }),
          });
          return;
        }

        if (node.name === 'Blockquote') {
          const line = doc.lineAt(node.from);
          const key = `${line.from}:quote`;
          if (!decoratedLines.has(key)) {
            decoratedLines.add(key);
            pending.push({
              from: line.from,
              to: line.from,
              deco: Decoration.line({ class: 'cm-mdxl-quote' }),
              isLine: true,
            });
          }
          return;
        }

        if (SYNTAX_MARK_NODES.has(node.name)) {
          if (!isRangeIntersectingSelection(view, node.from, node.to)) {
            pending.push({
              from: node.from,
              to: node.to,
              deco: Decoration.mark({ class: 'cm-mdxl-syntax-muted' }),
            });
          }
        }
      },
    });

    // Extended Markdown XL inline syntax (comments, notes, footnotes, citations)
    const slice = doc.sliceString(from, to);
    for (const { regex, className, delimLen } of EXTENDED_PATTERNS) {
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(slice)) !== null) {
        const mFrom = from + match.index;
        const mTo = mFrom + match[0].length;
        pending.push({
          from: mFrom,
          to: mTo,
          deco: Decoration.mark({ class: className }),
        });

        if (delimLen > 0 && !isRangeIntersectingSelection(view, mFrom, mTo)) {
          pending.push({
            from: mFrom,
            to: mFrom + delimLen,
            deco: Decoration.mark({ class: 'cm-mdxl-syntax-muted' }),
          });
          pending.push({
            from: mTo - delimLen,
            to: mTo,
            deco: Decoration.mark({ class: 'cm-mdxl-syntax-muted' }),
          });
        }
      }
    }
  }

  pending.sort((a, b) => {
    if (a.from !== b.from) return a.from - b.from;
    if (Boolean(a.isLine) !== Boolean(b.isLine)) return a.isLine ? -1 : 1;
    return a.to - b.to;
  });

  const builder = new RangeSetBuilder<Decoration>();
  for (const item of pending) {
    builder.add(item.from, item.to, item.deco);
  }
  return builder.finish();
}

export function markdownXlExtension(): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = buildMarkdownXlDecorations(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.selectionSet || update.viewportChanged) {
          this.decorations = buildMarkdownXlDecorations(update.view);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    },
  );
}
