import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { memo, useEffect, useRef } from 'react';
import { useAppStore } from '../store/appStore';
import { useGlueStore } from '../store/glueStore';
import { markdownXlExtension } from './extensions/markdownXl';
import { searchExtension, vimModeExtension } from './extensions/searchAndVim';
import { smartTypographyExtension } from './extensions/smartTypography';
import { focusModeExtension } from './extensions/typewriterFocus';

export interface GlueEditorHandle {
  focusStart: () => void;
  focusEnd: () => void;
  getSplitAtCursor: () => { before: string; after: string } | null;
}

interface GlueSheetEditorProps {
  relPath: string;
  readOnly: boolean;
  docVersion: number;
  externalReloadSeq: number;
  onFocus: (relPath: string) => void;
  onCrossBoundary: (relPath: string, direction: 'prev' | 'next') => void;
  onRegisterHandle: (relPath: string, handle: GlueEditorHandle | null) => void;
}

export const GlueSheetEditor = memo(function GlueSheetEditor({
  relPath,
  readOnly,
  docVersion,
  externalReloadSeq,
  onFocus,
  onCrossBoundary,
  onRegisterHandle,
}: GlueSheetEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const loadedDocVersionRef = useRef<number>(-1);
  const loadedReloadSeqRef = useRef<number>(0);
  const suppressUpdateRef = useRef<boolean>(false);

  const onFocusRef = useRef(onFocus);
  onFocusRef.current = onFocus;
  const onCrossBoundaryRef = useRef(onCrossBoundary);
  onCrossBoundaryRef.current = onCrossBoundary;

  const readOnlyCompRef = useRef(new Compartment());
  const smartCompRef = useRef(new Compartment());
  const focusCompRef = useRef(new Compartment());
  const vimCompRef = useRef(new Compartment());

  const locale = useAppStore((s) => s.locale);
  const editorSettings = useAppStore((s) => s.editor);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const item = useGlueStore.getState().itemsByPath[relPath];
    const initialDoc = item?.bodyMarkdown ?? '';
    const initialReadOnly = item?.document?.read_only ?? readOnly;
    const initialEditor = useAppStore.getState().editor;
    const initialLocale = useAppStore.getState().locale;

    const boundaryKeymap = keymap.of([
      {
        key: 'ArrowUp',
        run: (view) => {
          const head = view.state.selection.main.head;
          const line = view.state.doc.lineAt(head);
          if (line.number === 1) {
            onCrossBoundaryRef.current(relPath, 'prev');
            return true;
          }
          return false;
        },
      },
      {
        key: 'ArrowDown',
        run: (view) => {
          const head = view.state.selection.main.head;
          const line = view.state.doc.lineAt(head);
          if (line.number === view.state.doc.lines) {
            onCrossBoundaryRef.current(relPath, 'next');
            return true;
          }
          return false;
        },
      },
    ]);

    const view = new EditorView({
      state: EditorState.create({
        doc: initialDoc,
        extensions: [
          history(),
          boundaryKeymap,
          keymap.of([...defaultKeymap, ...historyKeymap]),
          markdown(),
          EditorView.lineWrapping,
          markdownXlExtension(),
          searchExtension(),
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
          vimCompRef.current.of(vimModeExtension(initialEditor.vim_mode ?? false)),
          EditorView.domEventHandlers({
            focus: () => {
              onFocusRef.current(relPath);
              return false;
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !suppressUpdateRef.current) {
              useGlueStore.getState().updateDraft(relPath, update.state.doc.toString());
            }
          }),
        ],
      }),
      parent,
    });

    viewRef.current = view;
    loadedDocVersionRef.current = item?.docVersion ?? docVersion;
    loadedReloadSeqRef.current = item?.externalReloadSeq ?? externalReloadSeq;

    onRegisterHandle(relPath, {
      focusStart: () => {
        view.focus();
        view.dispatch({ selection: { anchor: 0 } });
      },
      focusEnd: () => {
        view.focus();
        view.dispatch({ selection: { anchor: view.state.doc.length } });
      },
      getSplitAtCursor: () => {
        const pos = view.state.selection.main.head;
        const full = view.state.doc.toString();
        const before = full.slice(0, pos);
        const after = full.slice(pos);
        return { before, after };
      },
    });

    return () => {
      onRegisterHandle(relPath, null);
      view.destroy();
      viewRef.current = null;
    };
  }, [relPath, onRegisterHandle]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (loadedDocVersionRef.current === docVersion) return;

    const item = useGlueStore.getState().itemsByPath[relPath];
    if (!item) return;

    const externalReloaded = loadedReloadSeqRef.current !== externalReloadSeq;
    loadedDocVersionRef.current = docVersion;
    loadedReloadSeqRef.current = externalReloadSeq;

    suppressUpdateRef.current = true;
    try {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: item.bodyMarkdown },
        selection: externalReloaded ? undefined : { anchor: 0 },
      });
    } finally {
      suppressUpdateRef.current = false;
    }
  }, [relPath, docVersion, externalReloadSeq]);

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
        vimCompRef.current.reconfigure(vimModeExtension(editorSettings.vim_mode ?? false)),
      ],
    });
  }, [
    readOnly,
    locale,
    editorSettings.smart_typography,
    editorSettings.focus_mode,
    editorSettings.vim_mode,
  ]);

  return (
    <div
      ref={containerRef}
      data-testid={`glue-sheet-editor-${relPath}`}
      className="clio-editor-canvas w-full min-h-[120px]"
    />
  );
});
