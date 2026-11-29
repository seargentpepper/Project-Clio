import { Archive, Clock, FileStack, Filter, Folder, Search, Trash2 } from 'lucide-react';
import { memo } from 'react';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

export const LibrarySidebar = memo(function LibrarySidebar() {
  const locale = useAppStore((s) => s.locale);
  void locale;

  return (
    <aside
      data-testid="library-sidebar"
      aria-label={t('Library')}
      style={{
        width: '240px',
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-r flex flex-col justify-between shrink-0 select-none overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Quiet search field */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 stroke-[1.75] absolute left-2.5 top-2 text-[var(--ink-muted)] pointer-events-none" />
          <input
            type="text"
            readOnly
            placeholder={t('Search Library')}
            aria-label={t('Search Library')}
            onClick={() => useAppStore.getState().setCommandPaletteOpen(true)}
            style={{ backgroundColor: 'var(--bg-hover)' }}
            className="w-full rounded-[6px] py-1 pl-8 pr-2 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none cursor-pointer"
          />
        </div>

        {/* Library Groups */}
        <div>
          <h2 className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {t('Library')}
          </h2>
          <ul className="space-y-0.5">
            <li>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-[6px] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium">
                <span className="flex items-center gap-2 truncate">
                  <FileStack className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
                  <span className="truncate">{t('All Sheets')}</span>
                </span>
                <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-secondary)]">
                  1
                </span>
              </div>
            </li>
            <li>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors">
                <span className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                  <span className="truncate">{t('Local Library')}</span>
                </span>
                <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
                  1
                </span>
              </div>
            </li>
          </ul>
        </div>

        {/* Smart Filters */}
        <div>
          <h2 className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {t('Smart Filters')}
          </h2>
          <ul className="space-y-0.5">
            <li>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors">
                <span className="flex items-center gap-2 truncate">
                  <Clock className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                  <span className="truncate">{t('Modified Today')}</span>
                </span>
                <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
                  0
                </span>
              </div>
            </li>
            <li>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors">
                <span className="flex items-center gap-2 truncate">
                  <Filter className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                  <span className="truncate">{t('Darlings')}</span>
                </span>
                <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
                  0
                </span>
              </div>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Trash & Archive status */}
      <div
        style={{ borderColor: 'var(--border-hairline)' }}
        className="border-t px-3 py-2 flex items-center justify-between text-[12px] text-[var(--ink-muted)]"
      >
        <span className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Trash')}</span>
        </span>
        <Archive className="w-3.5 h-3.5 stroke-[1.75]" />
      </div>
    </aside>
  );
});
