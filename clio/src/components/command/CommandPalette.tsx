import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  AlignCenter,
  Check,
  Columns2,
  Eye,
  FolderOpen,
  Globe,
  Layers,
  Maximize2,
  Palette,
  PanelLeft,
  PanelRight,
  Scissors,
  Search,
  Sparkles,
  Terminal,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import { triggerSplitAtCursor } from '../../editor/splitAction';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useGlueStore } from '../../store/glueStore';
import { getOrderedFilteredSheets, useWorkspaceStore } from '../../store/workspaceStore';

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
  const editor = useAppStore((s) => s.editor);
  const setPageWidth = useAppStore((s) => s.setPageWidth);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const toggleTypewriterMode = useAppStore((s) => s.toggleTypewriterMode);
  const toggleSmartTypography = useAppStore((s) => s.toggleSmartTypography);
  const toggleVimMode = useAppStore((s) => s.toggleVimMode);

  const [query, setQuery] = useState('');

  if (!open) return null;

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
                heading={t('Glue & Splitting')}
                className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
              >
                <Command.Item
                  value="edit group in glue mode continuous"
                  onSelect={() =>
                    runAndClose(() => {
                      const ws = useWorkspaceStore.getState();
                      const visible = getOrderedFilteredSheets(ws);
                      if (visible.length > 0) {
                        void useGlueStore
                          .getState()
                          .openGlue(
                            visible.map((s) => s.rel_path),
                            ws.selectedFolderRelPath ?? t('All Sheets'),
                          );
                      }
                    })
                  }
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] font-normal normal-case tracking-normal text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
                    <span>{t('Edit group in Glue')}</span>
                  </span>
                </Command.Item>
                <Command.Item
                  value="split sheet at cursor ctrl shift s"
                  onSelect={() =>
                    runAndClose(() => {
                      void triggerSplitAtCursor();
                    })
                  }
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] font-normal normal-case tracking-normal text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Scissors className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
                    <span>{t('Split sheet at cursor')}</span>
                  </span>
                  <kbd className="text-[11px] text-[var(--ink-muted)]">Ctrl+Shift+S</kbd>
                </Command.Item>
              </Command.Group>

              <Command.Group
                heading={t('Library')}
                className="text-[11px] font-semibold text-[var(--ink-muted)] px-1"
              >
                <Command.Item
                  value={`${t('Open Folder…')} Open Folder Workspace`}
                  onSelect={() =>
                    runAndClose(() => void useWorkspaceStore.getState().pickAndOpenWorkspace())
                  }
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Open Folder…')}</span>
                  </span>
                </Command.Item>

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
                heading="Editor"
                className="text-[11px] font-semibold text-[var(--ink-muted)] px-1 pt-2"
              >
                <Command.Item
                  value="Toggle Typewriter Mode Typewriter Scroll"
                  onSelect={() => runAndClose(() => void toggleTypewriterMode())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <AlignCenter className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Typewriter Mode')}</span>
                  </span>
                  {editor.typewriter_mode && (
                    <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                  )}
                </Command.Item>

                <Command.Item
                  value="Toggle Smart Typography Quotes Dashes"
                  onSelect={() => runAndClose(() => void toggleSmartTypography())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Smart Typography')}</span>
                  </span>
                  {editor.smart_typography && (
                    <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                  )}
                </Command.Item>

                <Command.Item
                  value="Toggle Vim Mode Modal"
                  onSelect={() => runAndClose(() => void toggleVimMode())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                >
                  <span className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                    <span>{t('Toggle Vim Mode')}</span>
                  </span>
                  {editor.vim_mode && (
                    <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                  )}
                </Command.Item>

                {(['off', 'paragraph', 'sentence'] as const).map((mode) => {
                  const label =
                    mode === 'off'
                      ? 'Focus Mode: Off'
                      : mode === 'paragraph'
                        ? 'Focus Mode: Paragraph'
                        : 'Focus Mode: Sentence';
                  return (
                    <Command.Item
                      key={mode}
                      value={`Editor ${label}`}
                      onSelect={() => runAndClose(() => void setFocusMode(mode))}
                      className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                    >
                      <span className="flex items-center gap-2">
                        <Eye className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                        <span>{t(label)}</span>
                      </span>
                      {editor.focus_mode === mode && (
                        <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                      )}
                    </Command.Item>
                  );
                })}

                {(['regular', 'wide', 'wider'] as const).map((width) => {
                  const label =
                    width === 'regular'
                      ? 'Page Width: Regular'
                      : width === 'wide'
                        ? 'Page Width: Wide'
                        : 'Page Width: Wider';
                  return (
                    <Command.Item
                      key={width}
                      value={`Editor ${label}`}
                      onSelect={() => runAndClose(() => void setPageWidth(width))}
                      className="flex items-center justify-between px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                    >
                      <span className="flex items-center gap-2">
                        <Type className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)]" />
                        <span>{t(label)}</span>
                      </span>
                      {editor.page_width === width && (
                        <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />
                      )}
                    </Command.Item>
                  );
                })}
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
