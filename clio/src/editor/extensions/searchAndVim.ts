import { search, searchKeymap } from '@codemirror/search';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { vim } from '@replit/codemirror-vim';

export function searchExtension(): Extension {
  return [search({ top: true }), keymap.of(searchKeymap)];
}

export function vimModeExtension(enabled: boolean): Extension {
  if (!enabled) return [];
  return [
    vim(),
    EditorView.editorAttributes.of({ class: 'cm-vim-enabled' }),
  ];
}
