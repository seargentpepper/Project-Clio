import { MergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import * as Dialog from '@radix-ui/react-dialog';
import { RotateCcw, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { SnapshotDiffResult } from '../../bridge/clioBridge';
import { formatNumber, t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

interface SnapshotDiffModalProps {
  diff: SnapshotDiffResult | null;
  relPath: string | null;
  onClose: () => void;
  onRestore: (relPath: string, snapshotId: string) => Promise<boolean>;
}

export function SnapshotDiffModal({
  diff,
  relPath,
  onClose,
  onRestore,
}: SnapshotDiffModalProps) {
  const locale = useAppStore((s) => s.locale);
  const mergeContainerRef = useRef<HTMLDivElement | null>(null);
  void locale;

  useEffect(() => {
    const parent = mergeContainerRef.current;
    if (!parent || !diff) return;
    parent.innerHTML = '';

    const view = new MergeView({
      a: {
        doc: diff.snapshot_text,
        extensions: [
          EditorView.lineWrapping,
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
        ],
      },
      b: {
        doc: diff.current_text,
        extensions: [
          EditorView.lineWrapping,
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
        ],
      },
      parent,
    });

    return () => {
      view.destroy();
    };
  }, [diff]);

  return (
    <Dialog.Root
      open={Boolean(diff)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="snapshot-diff-modal"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[90vw] max-w-[880px] max-h-[82vh] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl flex flex-col overflow-hidden focus:outline-none"
        >
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between px-4 py-3 border-b shrink-0"
          >
            <div className="space-y-0.5">
              <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)]">
                {t('Version Comparison')}
              </Dialog.Title>
              {diff && (
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  +{formatNumber(diff.added_words)} / -{formatNumber(diff.removed_words)}{' '}
                  {t('words')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {diff && relPath && (
                <button
                  type="button"
                  data-testid="snapshot-restore-btn"
                  onClick={() => void onRestore(relPath, diff.snapshot_id)}
                  style={{ backgroundColor: 'var(--clio-accent)' }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium text-white hover:brightness-95"
                >
                  <RotateCcw className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>{t('Restore Version')}</span>
                </button>
              )}
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label={t('Close')}
                  className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="w-4 h-4 stroke-[1.75]" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="grid grid-cols-2 px-4 py-1.5 border-b text-[11px] font-medium text-[var(--ink-muted)] shrink-0"
          >
            <span>{t('Saved Version')}</span>
            <span>{t('Current Document')}</span>
          </div>

          <div
            ref={mergeContainerRef}
            data-testid="snapshot-merge-view"
            className="flex-1 min-h-[280px] overflow-y-auto p-3 text-[13px]"
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
