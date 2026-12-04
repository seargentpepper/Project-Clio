import { defaultKeymap, history, historyKeymap, redo, undo } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';
import { markdown } from '@codemirror/lang-markdown';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { memo, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { clioBridge } from '../bridge/clioBridge';
import { t } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { markdownXlExtension } from './extensions/markdownXl';
import { searchExtension, vimModeExtension } from './extensions/searchAndVim';
import { smartTypographyExtension } from './extensions/smartTypography';
import { setSpellMarksEffect, spellcheckExtension } from './extensions/spellcheck';
import { focusModeExtension, typewriterModeExtension } from './extensions/typewriterFocus';
import {
  type BlockStyleKind,
  type InlineFormatKind,
  type InsertElementKind,
  type ListKind,
  registerEditorActions,
} from './editorActions';
import { registerSplitAtCursorHandler } from './splitAction';

interface EditorCanvasProps {
  relPath: string;
}

export const EditorCanvas = memo(function EditorCanvas({ relPath }: EditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const loadedDocVersionRef = useRef<number>(-1);
  const loadedReloadSeqRef = useRef<number>(0);
  const suppressUpdateRef = useRef<boolean>(false);

  const readOnlyCompRef = useRef(new Compartment());
  const smartCompRef = useRef(new Compartment());
  const focusCompRef = useRef(new Compartment());
  const typewriterCompRef = useRef(new Compartment());
  const vimCompRef = useRef(new Compartment());

  const locale = useAppStore((s) => s.locale);
  const editorSettings = useAppStore((s) => s.editor);
  const readOnly = useEditorStore((s) => s.readOnly);
  const docVersion = useEditorStore((s) => s.docVersion);
  const externalReloadSeq = useEditorStore((s) => s.externalReloadSeq);

  // Mount imperative CodeMirror 6 instance once
  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const initialDoc = useEditorStore.getState().bodyMarkdown;
    const initialReadOnly = useEditorStore.getState().readOnly;
    const initialEditor = useAppStore.getState().editor;
    const initialLocale = useAppStore.getState().locale;

    const view = new EditorView({
      state: EditorState.create({
        doc: initialDoc,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          markdown(),
          EditorView.lineWrapping,
          markdownXlExtension(),
          searchExtension(),
          spellcheckExtension(),
          readOnlyCompRef.current.of([
            EditorState.readOnly.of(initialReadOnly),
            EditorView.editable.of(!initialReadOnly),
          ]),
          smartCompRef.current.of(
            smartTypographyExtension({
              enabled: initialEditor.smart_typography ?? true,
              locale: initialLocale,
            }),
          ),
          focusCompRef.current.of(focusModeExtension(initialEditor.focus_mode ?? 'off')),
          typewriterCompRef.current.of(
            typewriterModeExtension(initialEditor.typewriter_mode ?? false),
          ),
          vimCompRef.current.of(vimModeExtension(initialEditor.vim_mode ?? false)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !suppressUpdateRef.current) {
              useEditorStore.getState().updateDraft(update.state.doc.toString());
            }
          }),
        ],
      }),
      parent,
    });

    viewRef.current = view;
    loadedDocVersionRef.current = useEditorStore.getState().docVersion;
    loadedReloadSeqRef.current = useEditorStore.getState().externalReloadSeq;

    registerSplitAtCursorHandler(async () => {
      const ed = useEditorStore.getState();
      if (!ed.relPath || ed.readOnly) {
        toast.warning(t('Cannot split a read-only sheet'), { duration: 3500 });
        return;
      }
      const pos = view.state.selection.main.head;
      const full = view.state.doc.toString();
      const before = full.slice(0, pos);
      const after = full.slice(pos);
      if (!before.trim() || !after.trim()) {
        toast.warning(t('Place cursor between non-empty text to split sheet'), { duration: 3500 });
        return;
      }
      const res = await clioBridge.splitSheetAtOffset(ed.relPath, before, after, ed.diskHash);
      if (res.status === 'error') {
        toast.error(t(res.error.user_key), { duration: 4000 });
        return;
      }
      useWorkspaceStore.getState().applySnapshot(res.data.snapshot);
      await useWorkspaceStore.getState().selectSheet(res.data.new_sheet_document.summary.rel_path);
      view.focus();
    });

    registerEditorActions({
      jumpToOffset: (offset: number) => {
        const clamped = Math.max(0, Math.min(view.state.doc.length, offset));
        view.focus();
        view.dispatch({
          selection: { anchor: clamped },
          scrollIntoView: true,
        });
      },
      extractSelection: () => {
        const { from, to } = view.state.selection.main;
        if (from === to) return null;
        const selected = view.state.doc.sliceString(from, to);
        if (!selected.trim()) return null;
        view.dispatch({
          changes: { from, to, insert: '' },
          selection: { anchor: from },
        });
        view.focus();
        return selected;
      },
      insertAtCursor: (text: string) => {
        if (useEditorStore.getState().readOnly) return false;
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        view.focus();
        return true;
      },
      replaceRange: (from: number, to: number, replacement: string) => {
        if (useEditorStore.getState().readOnly) return false;
        const len = view.state.doc.length;
        const safeFrom = Math.max(0, Math.min(len, from));
        const safeTo = Math.max(safeFrom, Math.min(len, to));
        view.dispatch({
          changes: { from: safeFrom, to: safeTo, insert: replacement },
          selection: { anchor: safeFrom + replacement.length },
          scrollIntoView: true,
        });
        view.focus();
        return true;
      },
      setSpellMarks: (ranges) => {
        view.dispatch({
          effects: setSpellMarksEffect.of(ranges),
        });
      },
      undo: () => {
        if (useEditorStore.getState().readOnly) return false;
        view.focus();
        return undo(view);
      },
      redo: () => {
        if (useEditorStore.getState().readOnly) return false;
        view.focus();
        return redo(view);
      },
      openFindInSheet: () => {
        view.focus();
        return openSearchPanel(view);
      },
      pastePlainText: async () => {
        if (useEditorStore.getState().readOnly) return false;
        try {
          const text = await navigator.clipboard?.readText?.();
          if (typeof text !== 'string') return false;
          const { from, to } = view.state.selection.main;
          view.dispatch({
            changes: { from, to, insert: text },
            selection: { anchor: from + text.length },
          });
          view.focus();
          return true;
        } catch {
          toast.info(t('Clipboard unavailable for plain-text paste'), { duration: 3000 });
          return false;
        }
      },
      focusEditor: () => {
        view.focus();
        return true;
      },
      applyHeading: (level: 1 | 2 | 3 | 4 | 5 | 6) => {
        if (useEditorStore.getState().readOnly) return false;
        const line = view.state.doc.lineAt(view.state.selection.main.head);
        const stripped = line.text.replace(/^#{1,6}\s+/, '');
        const prefix = `${'#'.repeat(level)} `;
        const nextText = line.text.startsWith(prefix) ? stripped : `${prefix}${stripped}`;
        view.dispatch({
          changes: { from: line.from, to: line.to, insert: nextText },
          selection: { anchor: line.from + nextText.length },
        });
        view.focus();
        return true;
      },
      toggleInlineFormat: (kind: InlineFormatKind) => {
        if (useEditorStore.getState().readOnly) return false;
        const markers: Record<InlineFormatKind, string> = {
          bold: '**',
          italic: '*',
          highlight: '==',
          strike: '~~',
          code: '`',
        };
        const marker = markers[kind];
        const { from, to } = view.state.selection.main;
        const selected = view.state.doc.sliceString(from, to);
        if (
          selected.startsWith(marker) &&
          selected.endsWith(marker) &&
          selected.length >= marker.length * 2
        ) {
          const unwrapped = selected.slice(marker.length, selected.length - marker.length);
          view.dispatch({
            changes: { from, to, insert: unwrapped },
            selection: { anchor: from, head: from + unwrapped.length },
          });
        } else {
          const wrapped = `${marker}${selected}${marker}`;
          const cursorPos = selected.length === 0 ? from + marker.length : from + wrapped.length;
          view.dispatch({
            changes: { from, to, insert: wrapped },
            selection: { anchor: cursorPos },
          });
        }
        view.focus();
        return true;
      },
      toggleList: (kind: ListKind) => {
        if (useEditorStore.getState().readOnly) return false;
        const line = view.state.doc.lineAt(view.state.selection.main.head);
        const prefixes: Record<ListKind, string> = {
          bullet: '- ',
          ordered: '1. ',
          task: '- [ ] ',
        };
        const prefix = prefixes[kind];
        const stripped = line.text.replace(/^(\s*(?:- \[[ xX]\] |- |\d+\. ))/, '');
        const nextText = line.text.startsWith(prefix) ? stripped : `${prefix}${stripped}`;
        view.dispatch({
          changes: { from: line.from, to: line.to, insert: nextText },
          selection: { anchor: line.from + nextText.length },
        });
        view.focus();
        return true;
      },
      applyBlockStyle: (kind: BlockStyleKind) => {
        if (useEditorStore.getState().readOnly) return false;
        const { from, to } = view.state.selection.main;
        if (kind === 'quote') {
          const line = view.state.doc.lineAt(from);
          const nextText = line.text.startsWith('> ') ? line.text.slice(2) : `> ${line.text}`;
          view.dispatch({
            changes: { from: line.from, to: line.to, insert: nextText },
            selection: { anchor: line.from + nextText.length },
          });
        } else if (kind === 'codeblock') {
          const selected = view.state.doc.sliceString(from, to);
          const block = `\n\`\`\`\n${selected}\n\`\`\`\n`;
          view.dispatch({
            changes: { from, to, insert: block },
            selection: { anchor: from + 5 },
          });
        } else {
          const hr = '\n---\n';
          view.dispatch({
            changes: { from, to, insert: hr },
            selection: { anchor: from + hr.length },
          });
        }
        view.focus();
        return true;
      },
      insertElement: (kind: InsertElementKind) => {
        if (useEditorStore.getState().readOnly) return false;
        const { from, to } = view.state.selection.main;
        const selected = view.state.doc.sliceString(from, to);
        const templates: Record<InsertElementKind, { text: string; offset: number }> = {
          link: { text: `[${selected || 'texto'}](https://)`, offset: selected ? 3 : 1 },
          image: { text: `![${selected || 'imagen'}](ruta)`, offset: 2 },
          footnote: { text: `[^1]\n\n[^1]: ${selected || 'nota'}`, offset: 4 },
          comment: { text: `%%${selected}%%`, offset: 2 },
          table: {
            text: `\n| Columna 1 | Columna 2 |\n| --- | --- |\n| Celda | Celda |\n`,
            offset: 3,
          },
        };
        const tpl = templates[kind];
        view.dispatch({
          changes: { from, to, insert: tpl.text },
          selection: { anchor: from + tpl.offset },
        });
        view.focus();
        return true;
      },
    });

    return () => {
      registerSplitAtCursorHandler(null);
      registerEditorActions(null);
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Replace document cleanly when switching sheets or adopting external reload
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    if (loadedDocVersionRef.current === docVersion) return;

    const externalReloaded = loadedReloadSeqRef.current !== externalReloadSeq;
    const nextDoc = useEditorStore.getState().bodyMarkdown;

    loadedDocVersionRef.current = docVersion;
    loadedReloadSeqRef.current = externalReloadSeq;

    const prevScrollTop = view.scrollDOM.scrollTop;
    suppressUpdateRef.current = true;
    try {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: nextDoc },
        selection: externalReloaded ? undefined : { anchor: 0 },
      });
      if (externalReloaded) {
        view.scrollDOM.scrollTop = prevScrollTop;
      }
    } finally {
      suppressUpdateRef.current = false;
    }
  }, [relPath, docVersion, externalReloadSeq]);

  // Reconfigure compartments dynamically without recreating EditorView or losing cursor
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        readOnlyCompRef.current.reconfigure([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
        smartCompRef.current.reconfigure(
          smartTypographyExtension({
            enabled: editorSettings.smart_typography ?? true,
            locale,
          }),
        ),
        focusCompRef.current.reconfigure(focusModeExtension(editorSettings.focus_mode ?? 'off')),
        typewriterCompRef.current.reconfigure(
          typewriterModeExtension(editorSettings.typewriter_mode ?? false),
        ),
        vimCompRef.current.reconfigure(vimModeExtension(editorSettings.vim_mode ?? false)),
      ],
    });
  }, [
    readOnly,
    locale,
    editorSettings.smart_typography,
    editorSettings.focus_mode,
    editorSettings.typewriter_mode,
    editorSettings.vim_mode,
  ]);

  return (
    <div
      ref={containerRef}
      data-testid="editor-canvas"
      className="clio-editor-canvas w-full min-h-[420px]"
    />
  );
});

export default EditorCanvas;
