import { FileText, Plus } from 'lucide-react';
import { memo } from 'react';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

export const SheetListPane = memo(function SheetListPane() {
  const locale = useAppStore((s) => s.locale);
  void locale;

  return (
    <section
      data-testid="sheetlist-pane"
      aria-label={t('Sheets')}
      style={{
        width: '272px',
        backgroundColor: 'var(--bg-sheetlist)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-r flex flex-col shrink-0 select-none overflow-hidden"
    >
      <div
        style={{ borderColor: 'var(--border-subtle)' }}
        className="h-9 border-b px-3 flex items-center justify-between shrink-0"
      >
        <span className="text-[12px] font-semibold text-[var(--ink-primary)] truncate">
          {t('Sheets')}
        </span>
        <button
          type="button"
          disabled
          aria-label={t('Untitled Sheet')}
          className="p-1 rounded-[6px] text-[var(--ink-muted)] opacity-60 cursor-default"
        >
          <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <article
          style={{
            backgroundColor: 'var(--bg-active)',
            borderColor: 'var(--border-subtle)',
          }}
          className="rounded-[6px] p-3 border space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--ink-primary)] truncate">
              <FileText className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
              <span className="truncate">{t('Untitled Sheet')}</span>
            </span>
            <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-secondary)]">
              0
            </span>
          </div>
          <p className="text-[12px] text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
            {t('Stage 0 Workbench Ready')}
          </p>
        </article>
      </div>
    </section>
  );
});
