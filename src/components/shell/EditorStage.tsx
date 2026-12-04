import { AlertCircle, AlertTriangle, BookOpen, Check, CloudOff, FolderOpen, Loader2 } from 'lucide-react';
import { lazy, memo, Suspense } from 'react';
import type { PageWidth } from '../../bridge/clioBridge';
import { GlueEditorStack } from '../../editor/GlueEditorStack';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { useGlueStore } from '../../store/glueStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { CorkboardView } from '../corkboard/CorkboardView';
import { SpellcheckBar } from '../editor/SpellcheckBar';
import { SplitEditorPane } from './SplitEditorPane';

const LazyEditorCanvas = lazy(() => import('../../editor/EditorCanvas'));

const PAGE_WIDTH_MAX: Record<PageWidth, string> = {
  regular: '680px',
  wide: '820px',
  wider: '980px',
};

export const EditorStage = memo(function EditorStage() {
  const locale = useAppStore((s) => s.locale);
  const pageWidth = useAppStore((s) => s.editor.page_width ?? 'regular');
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const pickAndOpenWorkspace = useWorkspaceStore((s) => s.pickAndOpenWorkspace);

  const relPath = useEditorStore((s) => s.relPath);
  const summary = useEditorStore((s) => s.summary);
  const errorCode = useEditorStore((s) => s.errorCode);
  const frontmatterMalformed = useEditorStore((s) => s.frontmatterMalformed);
  const liveWordCount = useEditorStore((s) => s.liveWordCount);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const isDirty = useEditorStore((s) => s.isDirty);
  const typingFadeActive = useEditorStore((s) => s.typingFadeActive);
  const setTypingFadeActive = useEditorStore((s) => s.setTypingFadeActive);
  const flushActiveSheet = useEditorStore((s) => s.flushActiveSheet);
  const glueActive = useGlueStore((s) => s.active);
  const corkboardOpen = useWorkbenchViewStore((s) => s.corkboardOpen);
  const splitViewOpen = useWorkbenchViewStore((s) => s.splitViewOpen);
  const splitOrientation = useWorkbenchViewStore((s) => s.splitOrientation);

  if (!snapshot) {
    return (
      <main
        data-testid="editor-stage"
        style={{
          backgroundColor: 'var(--bg-stage)',
          fontFamily: 'var(--font-prose)',
        }}
        className="flex-1 min-w-0 h-full overflow-y-auto flex items-center justify-center px-6 xl:px-12 py-12"
      >
        <div className="w-full max-w-[440px] text-center space-y-5">
          <div className="space-y-2">
            <h1 className="text-[24px] font-semibold tracking-tight text-[var(--ink-primary)]">
              Clio
            </h1>
            <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)]">
              {t('Select a folder from your computer to begin writing')}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <button
              type="button"
              data-testid="open-folder-btn"
              onClick={() => void pickAndOpenWorkspace()}
              style={{
                backgroundColor: 'var(--clio-accent)',
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] text-[13px] font-medium text-white hover:brightness-95 transition-all"
            >
              <FolderOpen className="w-4 h-4 stroke-[1.75]" />
              <span>{t('Open Folder…')}</span>
            </button>
            <button
              type="button"
              data-testid="empty-state-bookshelf-btn"
              onClick={() => useAppStore.getState().setBookshelfOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] text-[13px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-all"
            >
              <BookOpen className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)]" />
              <span>{t('Open Bookshelf')}</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (corkboardOpen) {
    return <CorkboardView />;
  }

  if (glueActive) {
    const maxWidth = PAGE_WIDTH_MAX[pageWidth] ?? PAGE_WIDTH_MAX.regular;
    return (
      <main
        data-testid="editor-stage"
        data-page-width={pageWidth}
        style={{
          backgroundColor: 'var(--bg-stage)',
          fontFamily: 'var(--font-prose)',
        }}
        className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col"
      >
        <div className="flex-1 min-h-0 overflow-y-auto flex justify-center px-6 xl:px-12 py-8">
          <div style={{ maxWidth }} className="w-full transition-[max-width] duration-150">
            <GlueEditorStack />
          </div>
        </div>
      </main>
    );
  }

  if (errorCode === 'SYNC_CLOUD_PLACEHOLDER') {
    return (
      <main
        data-testid="editor-stage"
        style={{
          backgroundColor: 'var(--bg-stage)',
          fontFamily: 'var(--font-prose)',
        }}
        className="flex-1 min-w-0 h-full overflow-y-auto flex items-center justify-center px-6 xl:px-12 py-12"
      >
        <div className="w-full max-w-[440px] text-center space-y-3">
          <CloudOff className="w-7 h-7 stroke-[1.5] text-[var(--ink-muted)] mx-auto" />
          <p className="text-[14px] text-[var(--ink-secondary)]">
            {t('This file is stored in the cloud and not yet downloaded locally')}
          </p>
        </div>
      </main>
    );
  }

  if (!relPath || !summary) {
    return (
      <main
        data-testid="editor-stage"
        style={{
          backgroundColor: 'var(--bg-stage)',
          fontFamily: 'var(--font-prose)',
        }}
        className="flex-1 min-w-0 h-full overflow-y-auto flex justify-center px-6 xl:px-12 py-12"
      >
        <div className="w-full max-w-[680px] space-y-4">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--ink-primary)]">
            {snapshot.root_name}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-secondary)]">
            {t('No sheets in this folder')}
          </p>
        </div>
      </main>
    );
  }

  const maxWidth = PAGE_WIDTH_MAX[pageWidth] ?? PAGE_WIDTH_MAX.regular;

  const primaryCanvas = (
    <main
      data-testid="editor-stage"
      data-page-width={pageWidth}
      onMouseMove={() => {
        if (typingFadeActive) setTypingFadeActive(false);
      }}
      style={{
        backgroundColor: 'var(--bg-stage)',
        fontFamily: 'var(--font-prose)',
      }}
      className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col"
    >
      <SpellcheckBar />
      <div className="flex-1 min-h-0 overflow-y-auto flex justify-center px-6 xl:px-12 py-10">
        <div
          style={{ maxWidth }}
          className="w-full space-y-4 pb-20 transition-[max-width] duration-150"
        >
          {frontmatterMalformed && (
            <div
              data-testid="malformed-yaml-banner"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
              className="flex items-center gap-2 rounded-[6px] border px-3 py-2 text-[12px] text-[var(--ink-secondary)]"
            >
              <AlertTriangle className="w-3.5 h-3.5 stroke-[1.75] text-amber-500 shrink-0" />
              <span>
                {t('YAML metadata header is malformed — file preserved intact')} (
                {t('Read-only until YAML is repaired')})
              </span>
            </div>
          )}

          <Suspense fallback={<div className="min-h-[420px]" />}>
            <LazyEditorCanvas relPath={relPath} />
          </Suspense>
        </div>
      </div>

      {/* Minimalist Ulysses-style live status pill anchored inside EditorStage */}
      <div
        data-testid="editor-status-pill"
        data-save-status={saveStatus}
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          fontFamily: 'var(--font-ui)',
        }}
        className={`absolute bottom-4 right-5 z-20 flex items-center gap-2.5 rounded-full border px-3 py-1 text-[11px] text-[var(--ink-secondary)] shadow-sm select-none transition-opacity duration-300 ${typingFadeActive ? 'opacity-25 hover:opacity-100' : 'opacity-90 hover:opacity-100'
          }`}
      >
        <span data-testid="editor-word-count" className="tabular-nums font-medium text-[var(--ink-primary)]">
          {liveWordCount.toLocaleString(locale)} {t('words')}
        </span>

        <span className="text-[var(--border-hairline)]">·</span>

        {saveStatus === 'saving' && (
          <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>{t('Saving…')}</span>
          </span>
        )}
        {saveStatus === 'saved' && !isDirty && (
          <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
            <Check className="w-3 h-3 stroke-[2]" />
            <span>{t('Saved')}</span>
          </span>
        )}
        {saveStatus === 'idle' && isDirty && (
          <span className="text-[var(--ink-muted)]">{t('Editing…')}</span>
        )}
        {saveStatus === 'error' && (
          <button
            type="button"
            data-testid="editor-retry-save-btn"
            onClick={() => void flushActiveSheet()}
            className="inline-flex items-center gap-1 text-red-500 hover:underline"
          >
            <AlertCircle className="w-3 h-3 stroke-[2]" />
            <span>{t('Save failed — retry')}</span>
          </button>
        )}
      </div>
    </main>
  );

  if (splitViewOpen) {
    return (
      <div
        data-testid="split-view-container"
        data-orientation={splitOrientation}
        className={`flex-1 min-w-0 h-full flex overflow-hidden ${
          splitOrientation === 'vertical' ? 'flex-row' : 'flex-col'
        }`}
      >
        {primaryCanvas}
        <SplitEditorPane />
      </div>
    );
  }

  return primaryCanvas;
});
