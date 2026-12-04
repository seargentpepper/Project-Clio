import { AlertCircle, AlertTriangle, CloudOff, Layers, Loader2, RefreshCw, X } from 'lucide-react';
import { memo, useCallback, useEffect, useRef } from 'react';
import { formatNumber, t } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useGlueStore } from '../store/glueStore';
import { type GlueEditorHandle, GlueSheetEditor } from './GlueSheetEditor';
import { registerSplitAtCursorHandler } from './splitAction';

export const GlueEditorStack = memo(function GlueEditorStack() {
  const locale = useAppStore((s) => s.locale);
  const title = useGlueStore((s) => s.title);
  void locale;
  const loading = useGlueStore((s) => s.loading);
  const orderedPaths = useGlueStore((s) => s.orderedPaths);
  const itemsByPath = useGlueStore((s) => s.itemsByPath);
  const visibleCount = useGlueStore((s) => s.visibleCount);
  const focusedRelPath = useGlueStore((s) => s.focusedRelPath);
  const setFocusedRelPath = useGlueStore((s) => s.setFocusedRelPath);
  const loadMore = useGlueStore((s) => s.loadMore);
  const retrySheet = useGlueStore((s) => s.retrySheet);
  const flushSheet = useGlueStore((s) => s.flushSheet);
  const exitGlue = useGlueStore((s) => s.exitGlue);

  const handlesRef = useRef<Map<string, GlueEditorHandle>>(new Map());

  const handleRegister = useCallback((relPath: string, handle: GlueEditorHandle | null) => {
    if (handle) {
      handlesRef.current.set(relPath, handle);
    } else {
      handlesRef.current.delete(relPath);
    }
  }, []);

  const handleCrossBoundary = useCallback((fromRelPath: string, direction: 'prev' | 'next') => {
    const state = useGlueStore.getState();
    const visible = state.orderedPaths.slice(0, state.visibleCount);
    const idx = visible.indexOf(fromRelPath);
    if (idx < 0) return;

    const step = direction === 'next' ? 1 : -1;
    let cursor = idx + step;
    while (cursor >= 0 && cursor < visible.length) {
      const candidatePath = visible[cursor];
      const candidateItem = state.itemsByPath[candidatePath];
      if (candidateItem && candidateItem.document && !candidateItem.document.read_only) {
        const targetHandle = handlesRef.current.get(candidatePath);
        if (targetHandle) {
          state.setFocusedRelPath(candidatePath);
          if (direction === 'next') {
            targetHandle.focusStart();
          } else {
            targetHandle.focusEnd();
          }
          return;
        }
      }
      cursor += step;
    }
  }, []);

  useEffect(() => {
    registerSplitAtCursorHandler(async () => {
      const state = useGlueStore.getState();
      if (!state.active) return;
      const targetPath = state.focusedRelPath ?? state.orderedPaths[0];
      if (!targetPath) return;
      const handle = handlesRef.current.get(targetPath);
      const splitData = handle?.getSplitAtCursor();
      if (!splitData) return;
      const newRel = await state.splitSheet(targetPath, splitData.before, splitData.after);
      if (newRel) {
        setTimeout(() => {
          handlesRef.current.get(newRel)?.focusStart();
        }, 0);
      }
    });
    return () => {
      registerSplitAtCursorHandler(null);
    };
  }, []);

  const visiblePaths = orderedPaths.slice(0, visibleCount);
  const remaining = Math.max(0, orderedPaths.length - visiblePaths.length);
  const totalWords = orderedPaths.reduce(
    (acc, p) => acc + (itemsByPath[p]?.liveWordCount ?? 0),
    0,
  );

  return (
    <div data-testid="glue-editor-stack" className="w-full space-y-6 pb-20">
      {/* Subtle Glue header bar */}
      <div
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          fontFamily: 'var(--font-ui)',
        }}
        className="flex items-center justify-between gap-3 rounded-[8px] border px-3 py-2 text-[12px]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
          <span className="font-semibold text-[var(--ink-primary)] truncate">{title}</span>
          <span className="text-[var(--ink-muted)] tabular-nums shrink-0">
            · {orderedPaths.length} {t('files')} · {formatNumber(totalWords)} {t('words')}
          </span>
        </div>
        <button
          type="button"
          data-testid="exit-glue-btn"
          onClick={() => void exitGlue()}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0"
        >
          <X className="w-3 h-3 stroke-[1.75]" />
          <span>{t('Exit Continuous View')}</span>
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 text-[var(--ink-muted)] gap-2 text-[13px]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('Loading sheets…')}</span>
        </div>
      )}

      {!loading &&
        visiblePaths.map((relPath, idx) => {
          const item = itemsByPath[relPath];
          if (!item) return null;
          const fileLabel = item.document?.summary.title || relPath.split('/').pop() || relPath;
          const isFocused = focusedRelPath === relPath;

          return (
            <section
              key={relPath}
              data-testid={`glue-sheet-section-${relPath}`}
              className="space-y-3"
            >
              {/* Subtle sheet divider */}
              <div
                style={{
                  borderColor: isFocused ? 'var(--clio-accent)' : 'var(--border-subtle)',
                  fontFamily: 'var(--font-ui)',
                }}
                className={`flex items-center justify-between gap-2 pb-1.5 ${
                  idx > 0 ? 'border-t pt-5' : 'border-b'
                }`}
              >
                <span className="text-[11px] font-semibold tracking-wide text-[var(--ink-muted)] truncate">
                  {fileLabel}
                </span>
                <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)] shrink-0">
                  {item.saveStatus === 'saving' && <span>{t('Saving…')}</span>}
                  {item.saveStatus === 'error' && item.document && (
                    <button
                      type="button"
                      onClick={() => void flushSheet(relPath)}
                      className="inline-flex items-center gap-1 text-red-500 hover:underline"
                    >
                      <AlertCircle className="w-3 h-3" />
                      <span>{t('Retry save')}</span>
                    </button>
                  )}
                  <span className="tabular-nums">{formatNumber(item.liveWordCount)}</span>
                </div>
              </div>

              {item.error || !item.document ? (
                <div
                  data-testid={`glue-error-card-${relPath}`}
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    fontFamily: 'var(--font-ui)',
                  }}
                  className="flex items-center justify-between gap-3 rounded-[8px] border px-3.5 py-3 text-[12px] text-[var(--ink-secondary)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.error?.code === 'SYNC_CLOUD_PLACEHOLDER' ? (
                      <CloudOff className="w-4 h-4 stroke-[1.75] text-[var(--ink-muted)] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 stroke-[1.75] text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">
                      {t(item.error?.user_key ?? 'Requested file or folder was not found')}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`glue-retry-btn-${relPath}`}
                    onClick={() => void retrySheet(relPath)}
                    style={{ borderColor: 'var(--border-hairline)' }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0"
                  >
                    <RefreshCw className="w-3 h-3 stroke-[1.75]" />
                    <span>{t('Retry')}</span>
                  </button>
                </div>
              ) : (
                <>
                  {item.document.summary.frontmatter_malformed && (
                    <div
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      className="flex items-center gap-2 rounded-[6px] border px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 stroke-[1.75] text-amber-500 shrink-0" />
                      <span>
                        {t('YAML metadata header is malformed — file preserved intact')}
                      </span>
                    </div>
                  )}
                  <GlueSheetEditor
                    relPath={relPath}
                    readOnly={item.document.read_only}
                    docVersion={item.docVersion}
                    externalReloadSeq={item.externalReloadSeq}
                    onFocus={setFocusedRelPath}
                    onCrossBoundary={handleCrossBoundary}
                    onRegisterHandle={handleRegister}
                  />
                </>
              )}
            </section>
          );
        })}

      {!loading && remaining > 0 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            data-testid="glue-load-more-btn"
            onClick={loadMore}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              fontFamily: 'var(--font-ui)',
            }}
            className="px-4 py-1.5 rounded-[6px] border text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            {t('Load more')} ({remaining})
          </button>
        </div>
      )}
    </div>
  );
});
