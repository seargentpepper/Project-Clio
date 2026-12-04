import {
  BookPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  SpellCheck,
  X,
} from 'lucide-react';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useSpellStore } from '../../store/spellStore';

export function SpellcheckBar() {
  const locale = useAppStore((s) => s.locale);
  const active = useSpellStore((s) => s.active);
  void locale;
  const checking = useSpellStore((s) => s.checking);
  const lang = useSpellStore((s) => s.lang);
  const availableLanguages = useSpellStore((s) => s.availableLanguages);
  const issues = useSpellStore((s) => s.issues);
  const selectedIndex = useSpellStore((s) => s.selectedIndex);

  const setLanguage = useSpellStore((s) => s.setLanguage);
  const nextIssue = useSpellStore((s) => s.nextIssue);
  const prevIssue = useSpellStore((s) => s.prevIssue);
  const replaceCurrentWith = useSpellStore((s) => s.replaceCurrentWith);
  const ignoreCurrent = useSpellStore((s) => s.ignoreCurrent);
  const learnCurrent = useSpellStore((s) => s.learnCurrent);
  const closeSpellCheck = useSpellStore((s) => s.closeSpellCheck);

  if (!active) return null;

  const current = issues[selectedIndex] ?? null;

  return (
    <div
      data-testid="spellcheck-bar"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
        fontFamily: 'var(--font-ui)',
      }}
      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-[12px] shrink-0 z-20"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <SpellCheck className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
        <select
          data-testid="spellcheck-lang-select"
          aria-label={t('Spellcheck language')}
          value={lang}
          onChange={(e) => void setLanguage(e.target.value)}
          className="px-2 py-0.5 rounded-[5px] text-[11px] bg-[var(--bg-sidebar)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none"
        >
          {(availableLanguages.length > 0
            ? availableLanguages
            : [
                { code: 'en', label: 'English', source: 'builtin' },
                { code: 'es', label: 'Español', source: 'builtin' },
              ]
          ).map((item) => (
            <option key={item.code} value={item.code}>
              {item.label} ({item.code})
            </option>
          ))}
        </select>

        {checking ? (
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{t('Checking spelling…')}</span>
          </span>
        ) : current ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              {selectedIndex + 1}/{issues.length}
            </span>
            <span
              data-testid="spellcheck-current-word"
              className="px-2 py-0.5 rounded-[4px] bg-red-500/10 text-red-700 dark:text-red-300 font-medium"
            >
              {current.word}
            </span>
            <div className="flex items-center gap-1">
              {current.suggestions.slice(0, 4).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  data-testid={`spell-suggestion-${sug}`}
                  onClick={() => void replaceCurrentWith(sug)}
                  className="px-2 py-0.5 rounded-[5px] bg-[var(--bg-active)] text-[var(--clio-accent)] hover:brightness-95 font-medium transition-all"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <span
            data-testid="spellcheck-clean"
            className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
          >
            <Check className="w-3.5 h-3.5 stroke-[2]" />
            <span>{t('No spelling issues found')}</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {current && (
          <>
            <button
              type="button"
              data-testid="spell-ignore-btn"
              onClick={ignoreCurrent}
              className="px-2 py-1 rounded-[5px] text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              {t('Ignore')}
            </button>
            <button
              type="button"
              data-testid="spell-learn-btn"
              onClick={() => void learnCurrent()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <BookPlus className="w-3.5 h-3.5 stroke-[1.75]" />
              <span>{t('Learn word')}</span>
            </button>
            <button
              type="button"
              aria-label={t('Previous issue')}
              onClick={prevIssue}
              className="p-1 rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={t('Next issue')}
              onClick={nextIssue}
              className="p-1 rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <button
          type="button"
          data-testid="spell-close-btn"
          aria-label={t('Close spellcheck')}
          onClick={closeSpellCheck}
          className="p-1 rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
