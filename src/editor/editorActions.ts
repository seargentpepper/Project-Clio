import type { SpellMarkRange } from './extensions/spellcheck';

export interface EditorActionHandlers {
  jumpToOffset: (offset: number) => void;
  extractSelection: () => string | null;
  insertAtCursor: (text: string) => boolean;
  replaceRange?: (from: number, to: number, replacement: string) => boolean;
  setSpellMarks?: (ranges: SpellMarkRange[]) => void;
}

export interface InlineAnnotation {
  kind: 'comment' | 'note';
  text: string;
  offset: number;
}

let activeHandlers: EditorActionHandlers | null = null;

export function registerEditorActions(handlers: EditorActionHandlers | null): void {
  activeHandlers = handlers;
}

export function jumpToEditorOffset(offset: number): void {
  activeHandlers?.jumpToOffset(offset);
}

export function extractSelectionForDarling(): string | null {
  return activeHandlers ? activeHandlers.extractSelection() : null;
}

export function insertTextAtEditorCursor(text: string): boolean {
  return activeHandlers ? activeHandlers.insertAtCursor(text) : false;
}

export function replaceEditorRange(from: number, to: number, replacement: string): boolean {
  return activeHandlers?.replaceRange ? activeHandlers.replaceRange(from, to, replacement) : false;
}

export function setEditorSpellMarks(ranges: SpellMarkRange[]): void {
  activeHandlers?.setSpellMarks?.(ranges);
}

export function extractInlineAnnotations(markdown: string): InlineAnnotation[] {
  const results: InlineAnnotation[] = [];
  const pattern = /%%([\s\S]*?)%%|\{\+\+([\s\S]*?)\+\+\}/g;
  let match: RegExpExecArray | null = pattern.exec(markdown);
  while (match !== null) {
    if (match[1] !== undefined) {
      results.push({
        kind: 'comment',
        text: match[1].trim(),
        offset: match.index,
      });
    } else if (match[2] !== undefined) {
      results.push({
        kind: 'note',
        text: match[2].trim(),
        offset: match.index,
      });
    }
    match = pattern.exec(markdown);
  }
  return results;
}
