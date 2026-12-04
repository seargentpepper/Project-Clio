import type { SpellMarkRange } from './extensions/spellcheck';

export type InlineFormatKind = 'bold' | 'italic' | 'highlight' | 'strike' | 'code';
export type ListKind = 'bullet' | 'ordered' | 'task';
export type BlockStyleKind = 'quote' | 'codeblock' | 'hr';
export type InsertElementKind = 'link' | 'image' | 'footnote' | 'comment' | 'table';

export interface EditorActionHandlers {
  jumpToOffset: (offset: number) => void;
  extractSelection: () => string | null;
  insertAtCursor: (text: string) => boolean;
  replaceRange?: (from: number, to: number, replacement: string) => boolean;
  setSpellMarks?: (ranges: SpellMarkRange[]) => void;
  undo?: () => boolean;
  redo?: () => boolean;
  openFindInSheet?: () => boolean;
  pastePlainText?: () => Promise<boolean>;
  focusEditor?: () => boolean;
  applyHeading?: (level: 1 | 2 | 3 | 4 | 5 | 6) => boolean;
  toggleInlineFormat?: (kind: InlineFormatKind) => boolean;
  toggleList?: (kind: ListKind) => boolean;
  applyBlockStyle?: (kind: BlockStyleKind) => boolean;
  insertElement?: (kind: InsertElementKind) => boolean;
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

export function undoEditor(): boolean {
  return activeHandlers?.undo ? activeHandlers.undo() : false;
}

export function redoEditor(): boolean {
  return activeHandlers?.redo ? activeHandlers.redo() : false;
}

export function openEditorSearch(): boolean {
  return activeHandlers?.openFindInSheet ? activeHandlers.openFindInSheet() : false;
}

export async function pastePlainTextToEditor(): Promise<boolean> {
  return activeHandlers?.pastePlainText ? activeHandlers.pastePlainText() : false;
}

export function focusActiveEditor(): boolean {
  return activeHandlers?.focusEditor ? activeHandlers.focusEditor() : false;
}

export function applyEditorHeading(level: 1 | 2 | 3 | 4 | 5 | 6): boolean {
  return activeHandlers?.applyHeading ? activeHandlers.applyHeading(level) : false;
}

export function toggleEditorInlineFormat(kind: InlineFormatKind): boolean {
  return activeHandlers?.toggleInlineFormat ? activeHandlers.toggleInlineFormat(kind) : false;
}

export function toggleEditorList(kind: ListKind): boolean {
  return activeHandlers?.toggleList ? activeHandlers.toggleList(kind) : false;
}

export function applyEditorBlockStyle(kind: BlockStyleKind): boolean {
  return activeHandlers?.applyBlockStyle ? activeHandlers.applyBlockStyle(kind) : false;
}

export function insertEditorElement(kind: InsertElementKind): boolean {
  return activeHandlers?.insertElement ? activeHandlers.insertElement(kind) : false;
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
