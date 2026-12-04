import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  GoalFilterState,
  KeywordMatchMode,
  SavedSmartFilter,
} from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

interface SmartFilterModalProps {
  open: boolean;
  editingFilter: SavedSmartFilter | null;
  onOpenChange: (open: boolean) => void;
  onSave: (filter: SavedSmartFilter) => Promise<boolean>;
}

export function SmartFilterModal({
  open,
  editingFilter,
  onOpenChange,
  onSave,
}: SmartFilterModalProps) {
  const locale = useAppStore((s) => s.locale);
  void locale;
  const [name, setName] = useState('');
  const [keywordsRaw, setKeywordsRaw] = useState('');
  const [keywordMode, setKeywordMode] = useState<KeywordMatchMode>('all');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [goalState, setGoalState] = useState<GoalFilterState>('any');
  const [daysRaw, setDaysRaw] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingFilter) {
      setName(editingFilter.name);
      setKeywordsRaw((editingFilter.query.keywords ?? []).join(', '));
      setKeywordMode(editingFilter.query.keyword_mode ?? 'all');
      setText(editingFilter.query.text ?? '');
      setStatus(editingFilter.query.status ?? '');
      setGoalState(editingFilter.query.goal_state ?? 'any');
      setDaysRaw(
        editingFilter.query.modified_within_days != null
          ? String(editingFilter.query.modified_within_days)
          : '',
      );
    } else {
      setName('');
      setKeywordsRaw('');
      setKeywordMode('all');
      setText('');
      setStatus('');
      setGoalState('any');
      setDaysRaw('');
    }
  }, [open, editingFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const keywords = keywordsRaw
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const parsedDays = daysRaw.trim() ? Number.parseInt(daysRaw.trim(), 10) : null;
    const modifiedWithinDays =
      parsedDays !== null && Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : null;

    const filter: SavedSmartFilter = {
      id: editingFilter?.id ?? `filter-${Date.now()}`,
      name: trimmedName,
      query: {
        keywords,
        keyword_mode: keywordMode,
        text: text.trim() || null,
        status: status.trim() || null,
        goal_state: goalState,
        modified_within_days: modifiedWithinDays,
      },
    };

    const ok = await onSave(filter);
    if (ok) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="smart-filter-modal"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border p-4 shadow-xl focus:outline-none"
        >
          <div className="flex items-center justify-between mb-3">
            <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)]">
              {editingFilter ? t('Edit Smart Filter') : t('New Smart Filter')}
            </Dialog.Title>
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

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-[12px]">
            <label className="block space-y-1">
              <span className="text-[var(--ink-secondary)] font-medium">{t('Filter name')}</span>
              <input
                type="text"
                required
                autoFocus
                data-testid="smart-filter-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('e.g. Pending revision')}
                style={{
                  backgroundColor: 'var(--bg-stage)',
                  borderColor: 'var(--border-hairline)',
                }}
                className="w-full rounded-[6px] border px-2.5 py-1.5 text-[var(--ink-primary)] outline-none focus:border-[var(--clio-accent)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-2 block space-y-1">
                <span className="text-[var(--ink-secondary)] font-medium">
                  {t('Keywords (comma-separated)')}
                </span>
                <input
                  type="text"
                  data-testid="smart-filter-keywords-input"
                  value={keywordsRaw}
                  onChange={(e) => setKeywordsRaw(e.target.value)}
                  placeholder="revision, act-1"
                  style={{
                    backgroundColor: 'var(--bg-stage)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="w-full rounded-[6px] border px-2.5 py-1.5 text-[var(--ink-primary)] outline-none focus:border-[var(--clio-accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)] font-medium">{t('Match')}</span>
                <select
                  data-testid="smart-filter-keyword-mode"
                  value={keywordMode}
                  onChange={(e) => setKeywordMode(e.target.value as KeywordMatchMode)}
                  style={{
                    backgroundColor: 'var(--bg-stage)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none"
                >
                  <option value="all">AND</option>
                  <option value="any">OR</option>
                  <option value="none">NOT</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[var(--ink-secondary)] font-medium">{t('Contains text')}</span>
              <input
                type="text"
                data-testid="smart-filter-text-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('Title or excerpt contains…')}
                style={{
                  backgroundColor: 'var(--bg-stage)',
                  borderColor: 'var(--border-hairline)',
                }}
                className="w-full rounded-[6px] border px-2.5 py-1.5 text-[var(--ink-primary)] outline-none focus:border-[var(--clio-accent)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)] font-medium">{t('Status')}</span>
                <input
                  type="text"
                  data-testid="smart-filter-status-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="draft"
                  style={{
                    backgroundColor: 'var(--bg-stage)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none focus:border-[var(--clio-accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)] font-medium">{t('Goal')}</span>
                <select
                  data-testid="smart-filter-goal-state"
                  value={goalState}
                  onChange={(e) => setGoalState(e.target.value as GoalFilterState)}
                  style={{
                    backgroundColor: 'var(--bg-stage)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none"
                >
                  <option value="any">{t('Any')}</option>
                  <option value="pending">{t('Pending')}</option>
                  <option value="met">{t('Met')}</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)] font-medium">{t('Last N days')}</span>
                <input
                  type="number"
                  min={1}
                  data-testid="smart-filter-days-input"
                  value={daysRaw}
                  onChange={(e) => setDaysRaw(e.target.value)}
                  placeholder="7"
                  style={{
                    backgroundColor: 'var(--bg-stage)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none focus:border-[var(--clio-accent)]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  style={{ borderColor: 'var(--border-hairline)' }}
                  className="px-3 py-1.5 rounded-[6px] border text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  {t('Cancel')}
                </button>
              </Dialog.Close>
              <button
                type="submit"
                data-testid="smart-filter-save-btn"
                style={{ backgroundColor: 'var(--clio-accent)' }}
                className="px-3 py-1.5 rounded-[6px] font-medium text-white hover:brightness-95"
              >
                {t('Save Filter')}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
