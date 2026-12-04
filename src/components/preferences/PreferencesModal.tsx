import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type KeyboardEvent, useRef, useState } from 'react';
import type { FocusMode, PageWidth, ThemeMode } from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { formatShortcut } from '../../lib/shortcutsCatalog';
import { useAppStore } from '../../store/appStore';
import { useSpellStore } from '../../store/spellStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

type PrefTab = 'general' | 'appearance' | 'editor' | 'backups';

const TAB_ORDER: PrefTab[] = ['general', 'appearance', 'editor', 'backups'];

export function PreferencesModal() {
  const open = useAppStore((s) => s.preferencesOpen);
  const setOpen = useAppStore((s) => s.setPreferencesOpen);
  const platform = useAppStore((s) => s.platform);
  const locale = useAppStore((s) => s.locale);
  const availableLanguages = useAppStore((s) => s.availableLanguages);
  const setLocale = useAppStore((s) => s.setLocale);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const editor = useAppStore((s) => s.editor);
  const setPageWidth = useAppStore((s) => s.setPageWidth);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const toggleTypewriterMode = useAppStore((s) => s.toggleTypewriterMode);
  const toggleSmartTypography = useAppStore((s) => s.toggleSmartTypography);
  const toggleVimMode = useAppStore((s) => s.toggleVimMode);
  const uiZoomPct = useAppStore((s) => s.uiZoomPct);
  const editorZoomPct = useAppStore((s) => s.editorZoomPct);
  const adjustUiZoom = useAppStore((s) => s.adjustUiZoom);
  const resetUiZoom = useAppStore((s) => s.resetUiZoom);
  const adjustEditorZoom = useAppStore((s) => s.adjustEditorZoom);
  const resetEditorZoom = useAppStore((s) => s.resetEditorZoom);
  const hideEmptyFolders = useAppStore((s) => s.hideEmptyFolders);
  const toggleHideEmptyFolders = useAppStore((s) => s.toggleHideEmptyFolders);
  const backupEnabledWorkspaces = useAppStore((s) => s.backupEnabledWorkspaces);
  const enableBackupForWorkspace = useAppStore((s) => s.enableBackupForWorkspace);
  const disableBackupForWorkspace = useAppStore((s) => s.disableBackupForWorkspace);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);
  const spellLang = useSpellStore((s) => s.lang);
  const spellLanguages = useSpellStore((s) => s.availableLanguages);
  const setSpellLanguage = useSpellStore((s) => s.setLanguage);

  const [activeTab, setActiveTab] = useState<PrefTab>('general');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (!open) return null;

  const tabLabels: Record<PrefTab, string> = {
    general: t('General & Language'),
    appearance: t('Appearance & Typography'),
    editor: t('Editor'),
    backups: t('Backups & Folders'),
  };

  const handleTabKeyDown = (index: number, e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (index + 1) % TAB_ORDER.length;
      setActiveTab(TAB_ORDER[next]);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      setActiveTab(TAB_ORDER[prev]);
      tabRefs.current[prev]?.focus();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="preferences-modal"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl overflow-hidden outline-none"
        >
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between border-b px-5 py-3.5"
          >
            <div>
              <Dialog.Title className="text-[15px] font-semibold text-[var(--ink-primary)]">
                {t('Preferences')}
              </Dialog.Title>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {formatShortcut('preferences', platform)}
              </p>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                data-testid="preferences-close-btn"
                aria-label={t('Close')}
                className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </Dialog.Close>
          </div>

          <div
            role="tablist"
            aria-label={t('Preferences')}
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center gap-1 border-b px-5 py-2 bg-[var(--bg-panel)]"
          >
            {TAB_ORDER.map((tab, index) => (
              <button
                key={tab}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                data-testid={`preferences-tab-${tab}`}
                aria-selected={activeTab === tab}
                tabIndex={activeTab === tab ? 0 : -1}
                onClick={() => setActiveTab(tab)}
                onKeyDown={(e) => handleTabKeyDown(index, e)}
                className={`px-3 py-1.5 rounded-[6px] text-[12px] font-medium transition-colors outline-none ${
                  activeTab === tab
                    ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {tabLabels[tab]}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="p-5 space-y-4 min-h-[290px] max-h-[65vh] overflow-y-auto">
            {activeTab === 'general' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label
                      htmlFor="pref-ui-language"
                      className="text-[13px] font-medium text-[var(--ink-primary)] block"
                    >
                      {t('Interface Language')}
                    </label>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {t('Changes apply immediately across menus, panels, and editor typography')}
                    </p>
                  </div>
                  <select
                    id="pref-ui-language"
                    data-testid="preferences-language-select"
                    value={locale}
                    onChange={(e) => void setLocale(e.target.value)}
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="rounded-[6px] border px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)] min-w-[200px]"
                  >
                    {availableLanguages.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.native_name} ({lang.code})
                      </option>
                    ))}
                  </select>
                </div>

                {spellLanguages.length > 0 && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <label
                        htmlFor="pref-spell-language"
                        className="text-[13px] font-medium text-[var(--ink-primary)] block"
                      >
                        {t('Spellcheck Language')}
                      </label>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {t('Used when running on-demand spellcheck (F7)')}
                      </p>
                    </div>
                    <select
                      id="pref-spell-language"
                      value={spellLang}
                      onChange={(e) => void setSpellLanguage(e.target.value)}
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      className="rounded-[6px] border px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)] min-w-[200px]"
                    >
                      {spellLanguages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <span className="text-[13px] font-medium text-[var(--ink-primary)] block mb-2">
                    {t('Theme')}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'paper', 'night'] as ThemeMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        data-testid={`preferences-theme-${mode}`}
                        onClick={() => void setTheme(mode)}
                        style={{ borderColor: 'var(--border-hairline)' }}
                        className={`px-3 py-2 rounded-[6px] border text-[12px] font-medium transition-colors ${
                          theme === mode
                            ? 'bg-[var(--bg-active)] text-[var(--clio-accent)] border-[var(--clio-accent)]'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {t(mode === 'light' ? 'Light' : mode === 'paper' ? 'Paper' : 'Night')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[13px] font-medium text-[var(--ink-primary)] block mb-2">
                    {t('Page Width')}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['regular', 'wide', 'wider'] as PageWidth[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => void setPageWidth(w)}
                        style={{ borderColor: 'var(--border-hairline)' }}
                        className={`px-3 py-2 rounded-[6px] border text-[12px] font-medium transition-colors ${
                          editor.page_width === w
                            ? 'bg-[var(--bg-active)] text-[var(--clio-accent)] border-[var(--clio-accent)]'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {t(
                          w === 'regular'
                            ? 'Page Width: Regular'
                            : w === 'wide'
                              ? 'Page Width: Wide'
                              : 'Page Width: Wider',
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-[13px] font-medium text-[var(--ink-primary)]">
                    {t('Editor Zoom')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void adjustEditorZoom(-10)}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-2.5 py-1 rounded-[6px] border text-[12px] hover:bg-[var(--bg-hover)]"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => void resetEditorZoom()}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-3 py-1 rounded-[6px] border text-[12px] font-mono min-w-[64px] hover:bg-[var(--bg-hover)]"
                    >
                      {editorZoomPct}%
                    </button>
                    <button
                      type="button"
                      onClick={() => void adjustEditorZoom(10)}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-2.5 py-1 rounded-[6px] border text-[12px] hover:bg-[var(--bg-hover)]"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-[13px] font-medium text-[var(--ink-primary)]">
                    {t('Interface Zoom')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void adjustUiZoom(-10)}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-2.5 py-1 rounded-[6px] border text-[12px] hover:bg-[var(--bg-hover)]"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => void resetUiZoom()}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-3 py-1 rounded-[6px] border text-[12px] font-mono min-w-[64px] hover:bg-[var(--bg-hover)]"
                    >
                      {uiZoomPct}%
                    </button>
                    <button
                      type="button"
                      onClick={() => void adjustUiZoom(10)}
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-2.5 py-1 rounded-[6px] border text-[12px] hover:bg-[var(--bg-hover)]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'editor' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
                  <span className="text-[13px] text-[var(--ink-primary)]">
                    {t('Toggle Typewriter Mode')}
                  </span>
                  <input
                    type="checkbox"
                    checked={editor.typewriter_mode}
                    onChange={() => void toggleTypewriterMode()}
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
                  <span className="text-[13px] text-[var(--ink-primary)]">
                    {t('Toggle Smart Typography')}
                  </span>
                  <input
                    type="checkbox"
                    checked={editor.smart_typography}
                    onChange={() => void toggleSmartTypography()}
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
                  <span className="text-[13px] text-[var(--ink-primary)]">
                    {t('Toggle Vim Mode')}
                  </span>
                  <input
                    type="checkbox"
                    checked={editor.vim_mode}
                    onChange={() => void toggleVimMode()}
                  />
                </label>

                <div className="flex items-center justify-between gap-4 pt-1">
                  <span className="text-[13px] text-[var(--ink-primary)]">
                    {t('Focus Mode')}
                  </span>
                  <select
                    value={editor.focus_mode}
                    onChange={(e) => void setFocusMode(e.target.value as FocusMode)}
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="rounded-[6px] border px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)]"
                  >
                    <option value="off">{t('Focus Mode: Off')}</option>
                    <option value="paragraph">{t('Focus Mode: Paragraph')}</option>
                    <option value="sentence">{t('Focus Mode: Sentence')}</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'backups' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between gap-4 cursor-pointer py-1">
                  <div>
                    <span className="text-[13px] font-medium text-[var(--ink-primary)] block">
                      {t('Hide empty folders')}
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      {t('Hides folders that contain no Markdown sheets')}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={hideEmptyFolders}
                    onChange={() => void toggleHideEmptyFolders()}
                  />
                </label>

                <div
                  style={{ borderColor: 'var(--border-hairline)' }}
                  className="border-t pt-3 space-y-2"
                >
                  <span className="text-[13px] font-medium text-[var(--ink-primary)] block">
                    {t('Daily automatic backups (opt-in)')}
                  </span>
                  {mountedRoots.length === 0 ? (
                    <p className="text-[12px] text-[var(--ink-muted)]">
                      {t('No folders mounted in this session yet')}
                    </p>
                  ) : (
                    mountedRoots.map((root) => {
                      const enabled = backupEnabledWorkspaces.includes(root.root_path);
                      return (
                        <label
                          key={root.root_id}
                          className="flex items-center justify-between gap-3 py-1 cursor-pointer"
                        >
                          <span className="text-[12px] text-[var(--ink-primary)] truncate">
                            {root.root_name}
                          </span>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => {
                              if (enabled) {
                                void disableBackupForWorkspace(root.root_path);
                              } else {
                                void enableBackupForWorkspace(root.root_path);
                              }
                            }}
                          />
                        </label>
                      );
                    })
                  )}
                </div>

                <p
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  className="text-[11px] text-[var(--ink-secondary)] rounded-[6px] border p-3"
                >
                  {t(
                    'Sessions start clean for privacy. Choose which folders to add to this session or open solo.',
                  )}
                </p>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
