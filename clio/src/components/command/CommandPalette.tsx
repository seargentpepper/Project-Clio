import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  Check,
  Columns2,
  Globe,
  Maximize2,
  Palette,
  PanelLeft,
  PanelRight,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const theme = useAppStore((s) => s.theme);
  const locale = useAppStore((s) => s.locale);
  const availableLanguages = useAppStore((s) => s.availableLanguages);
  const toggleLibrary = useAppStore((s) => s.toggleLibrary);
  const toggleSheetList = useAppStore((s) => s.toggleSheetList);
  const toggleInspector = useAppStore((s) => s.toggleInspector);
  const toggleConcentrationMode = useAppStore((s) => s.toggleConcentrationMode);
  const setTheme = useAppStore((s) => s.setTheme);
  const setLocale = useAppStore((s) => s.setLocale);

  const [query, setQuery] = useState('');

  const runAndClose = (action: () => void) => {
    action();
    setQuery('');
    setOpen(false);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setQuery('');
        setOpen(nextOpen);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="command-palette-dialog"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-[16%] z-50 w-full max-w-[540px] -translate-x-1/2 rounded-[8px] border shadow-xl overflow-hidden outline-none"
        >
          <Dialog.Title className="sr-only">{t('Command Palette')}</Dialog.Title>
          <Command label={t('Command Palette')} loop className="w-full">
            <div
              style={{ borderColor: 'var(--border-hairline)' }}
              className="flex items-center gap-2.5 border-b px-3.5 h-11"
            >
              <Search className="w-4 h-4 stroke-[1.75] text-[var(--ink-muted)] shrink-0" />
              <Command.Input
                data-testid="command-palette-input"
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder={t('Type a command or search…')}
                className="w-full bg-transparent text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
              />
            </div>

            <Command.List className="max-h-[340px] overflow-y-auto p-2 space-y-1">
              <Command.Empty className="py-6 text-center text-[12px] text-[var(--ink-muted)]">
                {t('No matching commands')}
              </Command.Empty>

              <Command.Group
                heading={t('Library')}
                className="text-[11px] font-semibold text-[var(--ink-muted)] px-1"
              >
                <Command.Item
                  value={`${t('Toggle Library')} Library Ctrl+1`}
                  onSelect={() => runAndClose(() => void toggleLibrary())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <PanelLeft className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Library')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">Ctrl+1</span>
                </Command.Item>

                <Command.Item
                  value={`${t('Toggle Sheet List')} Sheets Ctrl+2`}
                  onSelect={() => runAndClose(() => void toggleSheetList())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Columns2 className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Sheet List')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">Ctrl+2</span>
                </Command.Item>

                <Command.Item
                  value={`${t('Toggle Concentration Mode')} Concentration Focus Ctrl+3`}
                  onSelect={() => runAndClose(() => void toggleConcentrationMode())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Maximize2 className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Concentration Mode')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">Ctrl+3</span>
                </Command.Item>

                <Command.Item
                  value={`${t('Toggle Inspector')} Inspector Ctrl+4`}
                  onSelect={() => runAndClose(() => void toggleInspector())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <PanelRight className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Inspector')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">Ctrl+4</span>
                </Command.Item>
              </Command.Group>

              <Command.Group
                heading="Theme"
                className="text-[11px] font-semibold text-[var(--ink-muted)] px-1 pt-2"
              >
                {(['light', 'paper', 'night'] as const).map((mode) => {
                  const label = mode === 'light' ? 'Light' : mode === 'paper' ? 'Paper' : 'Night';
                  return (
                    <Command.Item
                      key={mode}
                      value={`Theme ${label} ${t(label)}`}
                      onSelect={() => runAndClose(() => void setTheme(mode))}
                      className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                    >
                      <span className="flex items-center gap-2">
                        <Palette className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                        <span>{t(label)}</span>
                      </span>
                      {theme === mode && (
                        <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                      )}
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Group
                heading="Language"
                className="text-[11px] font-semibold text-[var(--ink-muted)] px-1 pt-2"
              >
                {availableLanguages.map((lang) => (
                  <Command.Item
                    key={lang.code}
                    value={`Language ${lang.native_name} ${lang.code}`}
                    onSelect={() => runAndClose(() => void setLocale(lang.code))}
                    className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                  >
                    <span className="flex items-center gap-2">
                      <Globe className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                      <span>{lang.native_name}</span>
                    </span>
                    {locale === lang.code && (
                      <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
