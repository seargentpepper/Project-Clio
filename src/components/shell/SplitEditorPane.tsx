import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { Columns2, Rows2, X } from 'lucide-react';
import { memo, useEffect, useRef } from 'react';
import { markdownXlExtension } from '../../editor/extensions/markdownXl';
import { smartTypographyExtension } from '../../editor/extensions/smartTypography';
import { formatNumber, t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const SplitEditorPane = memo(function SplitEditorPane() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const loadedVersionRef = useRef<number>(-1);
  const suppressRef = useRef<boolean>(false);
  const readOnlyCompRef = useRef(new Compartment());

  const locale = useAppStore((s) => s.locale);
  const smartTypography = useAppStore((s) => s.editor.smart_typography ?? true);
  const snapshot = useWorkspaceStore((s) => s.snapshot);

  const splitOrientation = useWorkbenchViewStore((s) => s.splitOrientation);
  const secondaryRelPath = useWorkbenchViewStore((s) => s.secondaryRelPath);
  const secondaryReadOnly = useWorkbenchViewStore((s) => s.secondaryReadOnly);
  const secondarySaveStatus = useWorkbenchViewStore((s) => s.secondarySaveStatus);
  const secondaryWordCount = useWorkbenchViewStore((s) => s.secondaryWordCount);
  const secondaryDocVersion = useWorkbenchViewStore((s) => s.secondaryDocVersion);
  const setSplitOrientation = useWorkbenchViewStore((s) => s.setSplitOrientation);
  const openSecondarySheet = useWorkbenchViewStore((s) => s.openSecondarySheet);
  const closeSplitView = useWorkbenchViewStore((s) => s.closeSplitView);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const initialBody = useWorkbenchViewStore.getState().secondaryBody;
    const initialReadOnly = useWorkbenchViewStore.getState().secondaryReadOnly;

    const view = new EditorView({
      state: EditorState.create({
        doc: initialBody,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          markdown(),
          EditorView.lineWrapping,
          markdownXlExtension(),
          smartTypographyExtension({ enabled: smartTypography, locale }),
          readOnlyCompRef.current.of([
            EditorState.readOnly.of(initialReadOnly),
            EditorView.editable.of(!initialReadOnly),
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !suppressRef.current) {
              useWorkbenchViewStore.getState().updateSecondaryDraft(update.state.doc.toString());
            }
          }),
        ],
      }),
      parent,
    });

    viewRef.current = view;
    loadedVersionRef.current = useWorkbenchViewStore.getState().secondaryDocVersion;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [locale, smartTypography]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (loadedVersionRef.current === secondaryDocVersion) return;

    loadedVersionRef.current = secondaryDocVersion;
    const nextDoc = useWorkbenchViewStore.getState().secondaryBody;
    suppressRef.current = true;
    try {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: nextDoc },
        selection: { anchor: 0 },
      });
    } finally {
      suppressRef.current = false;
    }
  }, [secondaryDocVersion, secondaryRelPath]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompRef.current.reconfigure([
        EditorState.readOnly.of(secondaryReadOnly),
        EditorView.editable.of(!secondaryReadOnly),
      ]),
    });
  }, [secondaryReadOnly]);

  const allSheets = snapshot?.sheets ?? [];

  return (
    <section
      data-testid="split-editor-pane"
      style={{
        backgroundColor: 'var(--bg-stage)',
        borderColor: 'var(--border-hairline)',
      }}
      className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
        splitOrientation === 'vertical' ? 'border-l' : 'border-t'
      }`}
    >
      <div
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          fontFamily: 'var(--font-ui)',
        }}
        className="h-9 border-b px-3 flex items-center justify-between gap-2 shrink-0"
      >
        <select
          data-testid="split-sheet-selector"
          aria-label={t('Secondary sheet')}
          value={secondaryRelPath ?? ''}
          onChange={(e) => {
            if (e.target.value) void openSecondarySheet(e.target.value);
          }}
          style={{
            backgroundColor: 'var(--bg-hover)',
            color: 'var(--ink-primary)',
          }}
          className="flex-1 min-w-0 max-w-[260px] rounded-[5px] px-2 py-0.5 text-[11px] outline-none cursor-pointer"
        >
          {allSheets.map((s) => (
            <option key={s.rel_path} value={s.rel_path}>
              {s.title}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] shrink-0">
          <span className="tabular-nums">
            {formatNumber(secondaryWordCount)} {t('words')}
          </span>
          {secondarySaveStatus === 'saving' && <span>· {t('Saving…')}</span>}
          <button
            type="button"
            data-testid="split-orientation-toggle"
            title={
              splitOrientation === 'vertical' ? t('Split Horizontally') : t('Split Vertically')
            }
            onClick={() =>
              setSplitOrientation(splitOrientation === 'vertical' ? 'horizontal' : 'vertical')
            }
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]"
          >
            {splitOrientation === 'vertical' ? (
              <Rows2 className="w-3.5 h-3.5 stroke-[1.75]" />
            ) : (
              <Columns2 className="w-3.5 h-3.5 stroke-[1.75]" />
            )}
          </button>
          <button
            type="button"
            data-testid="close-split-view-btn"
            aria-label={t('Close Split View')}
            onClick={() => void closeSplitView()}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]"
          >
            <X className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6">
        <div
          ref={containerRef}
          data-testid="split-editor-canvas"
          style={{ fontFamily: 'var(--font-prose)' }}
          className="clio-editor-canvas w-full max-w-[680px] mx-auto min-h-[300px]"
        />
      </div>
    </section>
  );
});
