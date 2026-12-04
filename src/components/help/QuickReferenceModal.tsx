import * as Dialog from '@radix-ui/react-dialog';
import { BookOpenCheck, Keyboard, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { focusActiveEditor } from '../../editor/editorActions';
import { t } from '../../i18n';
import {
  formatShortcut,
  getShortcutsByCategory,
  type ShortcutCategory,
} from '../../lib/shortcutsCatalog';
import { useAppStore } from '../../store/appStore';

interface SyntaxGuideItem {
  syntax: string;
  labelKey: string;
}

const MARKDOWN_SYNTAX_ITEMS: SyntaxGuideItem[] = [
  { syntax: '# / ## / ###', labelKey: 'Headings 1–6' },
  { syntax: '**texto**', labelKey: 'Bold' },
  { syntax: '*texto*', labelKey: 'Italic' },
  { syntax: '==texto==', labelKey: 'Highlight' },
  { syntax: '~~texto~~', labelKey: 'Strikethrough' },
  { syntax: '`código`', labelKey: 'Inline Code' },
  { syntax: '- / 1. / - [ ]', labelKey: 'Lists and task checkboxes' },
  { syntax: '> cita', labelKey: 'Blockquote' },
  { syntax: '%%...%%', labelKey: 'Private inline comment (excluded from export)' },
  { syntax: '{++nota++}', labelKey: 'Inline editorial note' },
  { syntax: '[^1]', labelKey: 'Footnote reference and definition' },
  { syntax: '---', labelKey: 'Horizontal Rule' },
];

export function QuickReferenceModal() {
  const open = useAppStore((s) => s.quickReferenceOpen);
  const setOpen = useAppStore((s) => s.setQuickReferenceOpen);
  const platform = useAppStore((s) => s.platform);
  const locale = useAppStore((s) => s.locale);
  const [filter, setFilter] = useState('');

  void locale;

  const shortcutGroups = useMemo(() => getShortcutsByCategory(), []);

  if (!open) return null;

  const query = filter.trim().toLowerCase();

  const categoryLabels: Record<ShortcutCategory, string> = {
    file: t('File'),
    edit: t('Edit'),
    markup: t('Markup'),
    view: t('View'),
    project: t('Project'),
    help: t('Help'),
  };

  const handleClose = () => {
    setFilter('');
    setOpen(false);
    requestAnimationFrame(() => {
      focusActiveEditor();
    });
  };

  const filteredSyntax = MARKDOWN_SYNTAX_ITEMS.filter(
    (item) =>
      !query ||
      item.syntax.toLowerCase().includes(query) ||
      t(item.labelKey).toLowerCase().includes(query),
  );

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleClose();
        } else {
          setOpen(true);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="quick-reference-modal"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-[740px] max-h-[82vh] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl flex flex-col overflow-hidden outline-none"
        >
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between border-b px-5 py-3.5 shrink-0"
          >
            <div>
              <Dialog.Title className="text-[15px] font-semibold text-[var(--ink-primary)]">
                {t('Quick Reference')}
              </Dialog.Title>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {t('Markdown syntax and active keyboard shortcuts')}
              </p>
            </div>
            <button
              type="button"
              data-testid="quick-reference-close-btn"
              aria-label={t('Close')}
              onClick={handleClose}
              className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>

          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center gap-2 border-b px-5 py-2.5 shrink-0"
          >
            <Search className="w-4 h-4 stroke-[1.75] text-[var(--ink-muted)] shrink-0" />
            <input
              type="text"
              data-testid="quick-reference-search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('Filter shortcuts or Markdown syntax…')}
              className="w-full bg-transparent text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
            />
          </div>

          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <BookOpenCheck className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Markdown Syntax')}</span>
              </h2>
              <div className="space-y-1.5">
                {filteredSyntax.map((item) => (
                  <div
                    key={item.syntax}
                    style={{ borderColor: 'var(--border-subtle)' }}
                    className="flex items-center justify-between gap-3 py-1.5 border-b text-[12px]"
                  >
                    <code className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-panel)] text-[var(--clio-accent)] shrink-0">
                      {item.syntax}
                    </code>
                    <span className="text-[var(--ink-primary)] text-right">
                      {t(item.labelKey)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Keyboard className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Keyboard Shortcuts')}</span>
              </h2>
              {shortcutGroups.map((group) => {
                const entries = group.entries.filter((entry) => {
                  if (!query) return true;
                  const sc = formatShortcut(entry.id, platform).toLowerCase();
                  return (
                    t(entry.labelKey).toLowerCase().includes(query) || sc.includes(query)
                  );
                });
                if (entries.length === 0) return null;
                return (
                  <div key={group.category} className="space-y-1">
                    <h3 className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                      {categoryLabels[group.category]}
                    </h3>
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        style={{ borderColor: 'var(--border-subtle)' }}
                        className="flex items-center justify-between gap-3 py-1 border-b text-[12px]"
                      >
                        <span className="text-[var(--ink-primary)]">{t(entry.labelKey)}</span>
                        <kbd className="font-mono text-[11px] text-[var(--ink-muted)] shrink-0">
                          {formatShortcut(entry.id, platform)}
                        </kbd>
                      </div>
                    ))}
                  </div>
                );
              })}
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AboutClioModal() {
  const open = useAppStore((s) => s.aboutOpen);
  const setOpen = useAppStore((s) => s.setAboutOpen);
  const locale = useAppStore((s) => s.locale);

  void locale;

  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="about-clio-modal"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border p-5 shadow-2xl outline-none space-y-3"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-[16px] font-semibold text-[var(--ink-primary)]">
              Clio
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('Close')}
                className="p-1 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </Dialog.Close>
          </div>
          <p className="text-[12px] text-[var(--ink-secondary)] leading-relaxed">
            {t(
              'Local-first, open-source writing studio for distraction-free Markdown manuscripts with atomic persistence.',
            )}
          </p>
          <p className="text-[11px] font-mono text-[var(--ink-muted)]">v1.1.0-beta.1</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
