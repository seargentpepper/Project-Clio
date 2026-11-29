import { Tag, Target } from 'lucide-react';
import { memo } from 'react';
import { formatNumber, t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const InspectorDrawer = memo(function InspectorDrawer() {
  const locale = useAppStore((s) => s.locale);
  const activePreview = useWorkspaceStore((s) => s.activePreview);
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const selectedSheetRelPath = useWorkspaceStore((s) => s.selectedSheetRelPath);

  void locale;

  const summary =
    activePreview?.summary ??
    snapshot?.sheets.find((s) => s.rel_path === selectedSheetRelPath) ??
    null;

  const wordCount = summary?.word_count ?? 0;
  const charCount = summary?.char_count ?? 0;
  const goal = summary?.metadata.goal ?? 1200;
  const ratio = goal > 0 ? Math.min(1, wordCount / goal) : 0;

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference * (1 - ratio);

  const keywords = summary?.metadata.keywords ?? [];
  const status = summary?.metadata.status ?? null;

  return (
    <aside
      data-testid="inspector-drawer"
      aria-label={t('Inspector')}
      style={{
        width: '280px',
        backgroundColor: 'var(--bg-inspector)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-l flex flex-col shrink-0 select-none overflow-y-auto p-4 space-y-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          {t('Goal Progress')}
        </h2>
        <Target className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
      </div>

      {/* Single crisp #0A84FF SVG goal ring */}
      <div className="flex items-center gap-4 px-1">
        <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="4"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="var(--clio-accent)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={progressOffset}
          />
        </svg>
        <div className="space-y-1">
          <div className="clio-counter tabular-nums text-[20px] font-semibold leading-none text-[var(--ink-primary)]">
            {formatNumber(wordCount)} / {formatNumber(goal)}
          </div>
          <div className="text-[12px] text-[var(--ink-secondary)]">{t('Words')}</div>
        </div>
      </div>

      <div
        style={{ borderColor: 'var(--border-hairline)' }}
        className="border-t pt-4 space-y-2 text-[12px]"
      >
        <div className="flex items-center justify-between">
          <span className="text-[var(--ink-secondary)]">{t('Words')}</span>
          <span className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]">
            {formatNumber(wordCount)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--ink-secondary)]">{t('Characters')}</span>
          <span className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]">
            {formatNumber(charCount)}
          </span>
        </div>
        {status && (
          <div className="flex items-center justify-between">
            <span className="text-[var(--ink-secondary)]">{t('Status')}</span>
            <span className="font-medium text-[var(--ink-primary)]">{status}</span>
          </div>
        )}
      </div>

      {keywords.length > 0 && (
        <div
          style={{ borderColor: 'var(--border-hairline)' }}
          className="border-t pt-4 space-y-2"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t('Keywords')}
            </h3>
            <Tag className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((kw) => (
              <span
                key={kw}
                style={{
                  backgroundColor: 'var(--bg-hover)',
                  color: 'var(--ink-secondary)',
                }}
                className="px-2 py-0.5 rounded text-[11px] font-medium"
              >
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
});
