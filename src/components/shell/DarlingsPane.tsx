import { Copy, CornerDownLeft, Heart, Trash2, X } from 'lucide-react';
import { memo, useEffect } from 'react';
import { toast } from 'sonner';
import { insertTextAtEditorCursor } from '../../editor/editorActions';
import { t } from '../../i18n';
import { DEFAULT_SHEET_LIST_WIDTH, useAppStore } from '../../store/appStore';
import { useInspectorStore } from '../../store/inspectorStore';

export const DarlingsPane = memo(function DarlingsPane() {
  const locale = useAppStore((s) => s.locale);
  const sheetListWidth = useAppStore((s) => s.layout.sheet_list_width ?? DEFAULT_SHEET_LIST_WIDTH);
  void locale;
  const darlings = useInspectorStore((s) => s.darlings);
  const loadDarlings = useInspectorStore((s) => s.loadDarlings);
  const deleteDarling = useInspectorStore((s) => s.deleteDarling);
  const setDarlingsOpen = useInspectorStore((s) => s.setDarlingsOpen);

  useEffect(() => {
    void loadDarlings();
  }, [loadDarlings]);

  const handleInsert = (markdown: string) => {
    const ok = insertTextAtEditorCursor(markdown);
    if (ok) {
      toast.success(t('Inserted at cursor'), { duration: 2000 });
    } else {
      toast.warning(t('Open an editable sheet to insert text'), { duration: 3000 });
    }
  };

  const handleCopy = async (markdown: string) => {
    try {
      await navigator.clipboard?.writeText(markdown);
      toast.success(t('Copied to clipboard'), { duration: 2000 });
    } catch {
      toast.error(t('Could not copy to clipboard'), { duration: 3000 });
    }
  };

  return (
    <section
      data-testid="darlings-pane"
      aria-label={t('Saved Clippings')}
      style={{
        width: `${sheetListWidth}px`,
        backgroundColor: 'var(--bg-sheetlist)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-r flex flex-col shrink-0 select-none overflow-hidden"
    >
      <div
        style={{ borderColor: 'var(--border-subtle)' }}
        className="h-9 border-b px-3 flex items-center justify-between gap-2 shrink-0"
      >
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)] truncate">
          <Heart className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
          <span>{t('Saved Clippings')}</span>
          <span className="text-[11px] font-normal text-[var(--ink-muted)] tabular-nums">
            ({darlings.length})
          </span>
        </span>
        <button
          type="button"
          data-testid="close-darlings-btn"
          aria-label={t('Close Saved Clippings')}
          onClick={() => setDarlingsOpen(false)}
          className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
        >
          <X className="w-3.5 h-3.5 stroke-[1.75]" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {darlings.length === 0 ? (
          <div className="px-3 py-8 text-center text-[12px] text-[var(--ink-muted)] space-y-1">
            <p>{t('No saved clippings yet')}</p>
            <p className="text-[11px]">
              {t('Select text in the editor and use Ctrl+K → Save to Saved Clippings')}
            </p>
          </div>
        ) : (
          darlings.map((entry) => (
            <article
              key={entry.id}
              data-testid={`darling-card-${entry.id}`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
              className="rounded-[6px] border p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                <span className="truncate font-medium">
                  {entry.source_rel_path || t('Untitled')}
                </span>
                <span className="tabular-nums shrink-0">{entry.created_at_utc.slice(0, 10)}</span>
              </div>
              <p className="text-[12px] text-[var(--ink-primary)] whitespace-pre-wrap line-clamp-5 leading-relaxed">
                {entry.markdown}
              </p>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  data-testid={`darling-insert-btn-${entry.id}`}
                  onClick={() => handleInsert(entry.markdown)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--clio-accent)] hover:underline"
                >
                  <CornerDownLeft className="w-3 h-3 stroke-[1.75]" />
                  <span>{t('Insert at cursor')}</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={t('Copy')}
                    onClick={() => void handleCopy(entry.markdown)}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <Copy className="w-3 h-3 stroke-[1.75]" />
                  </button>
                  <button
                    type="button"
                    data-testid={`darling-delete-btn-${entry.id}`}
                    title={t('Delete')}
                    onClick={() => void deleteDarling(entry.id)}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[#D9383A]"
                  >
                    <Trash2 className="w-3 h-3 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
});
