import {
  BookOpen,
  Columns2,
  Download,
  Maximize2,
  Minus,
  PanelLeft,
  PanelRight,
  Search,
  Square,
  SunMoon,
  X,
} from 'lucide-react';
import { memo, type MouseEvent } from 'react';
import { clioBridge, type ThemeMode } from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { formatShortcut } from '../../lib/shortcutsCatalog';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { useExportStore } from '../../store/exportStore';
import { parseScopedRelPath, useWorkspaceStore } from '../../store/workspaceStore';

const THEME_CYCLE: ThemeMode[] = ['light', 'paper', 'night'];

const InspectorToggleButton = memo(function InspectorToggleButton() {
  const inspectorOpen = useAppStore((s) => s.layout.inspector_open);
  const platform = useAppStore((s) => s.platform);
  const toggleInspector = useAppStore((s) => s.toggleInspector);
  return (
    <button
      type="button"
      data-testid="toggle-inspector-btn"
      aria-pressed={inspectorOpen}
      title={`${t('Toggle Inspector')} (${formatShortcut('toggle_inspector', platform)})`}
      onClick={() => void toggleInspector()}
      className={`p-1.5 rounded-[6px] transition-colors ${
        inspectorOpen
          ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
      }`}
    >
      <PanelRight className="w-4 h-4 stroke-[1.75]" />
    </button>
  );
});

export const TitleBar = memo(function TitleBar() {
  const platform = useAppStore((s) => s.platform);
  const theme = useAppStore((s) => s.theme);
  const locale = useAppStore((s) => s.locale);
  const libraryOpen = useAppStore((s) => s.layout.library_open);
  const sheetListOpen = useAppStore((s) => s.layout.sheet_list_open);
  const concentrationMode = useAppStore((s) => s.layout.concentration_mode);
  const toggleLibrary = useAppStore((s) => s.toggleLibrary);
  const toggleSheetList = useAppStore((s) => s.toggleSheetList);
  const toggleConcentrationMode = useAppStore((s) => s.toggleConcentrationMode);
  const setTheme = useAppStore((s) => s.setTheme);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const rootName = useWorkspaceStore((s) => {
    const activeParsed = s.selectedSheetRelPath ? parseScopedRelPath(s.selectedSheetRelPath) : null;
    if (activeParsed) {
      const owner = s.mountedRoots.find((r) => r.root_id === activeParsed.rootId);
      if (owner) return owner.root_name;
    }
    const focusedRoot = s.activeRootId
      ? s.mountedRoots.find((r) => r.root_id === s.activeRootId)
      : s.mountedRoots[0];
    return focusedRoot?.root_name ?? s.snapshot?.root_name ?? null;
  });
  const activeSheetTitle = useWorkspaceStore((s) => s.activePreview?.summary.title ?? null);
  const typingFadeActive = useEditorStore((s) => s.typingFadeActive);
  const requestWindowClose = useEditorStore((s) => s.requestWindowClose);

  void locale;

  const isInteractiveTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('button, input, a, [role="button"], [data-no-drag="true"]'));
  };

  const handleMouseDown = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.detail > 1) return;
    if (isInteractiveTarget(event.target)) return;
    void clioBridge.startDraggingWindow();
  };

  const handleDoubleClick = (event: MouseEvent<HTMLElement>) => {
    if (isInteractiveTarget(event.target)) return;
    void clioBridge.toggleMaximizeWindow();
  };

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    void setTheme(next);
  };

  return (
    <header
      data-testid="clio-titlebar"
      style={{
        height: '44px',
        backgroundColor: 'var(--bg-titlebar)',
        borderColor: 'var(--border-hairline)',
      }}
      className={`border-b flex items-center justify-between px-3 select-none shrink-0 z-30 transition-opacity duration-200 ${
        concentrationMode || typingFadeActive
          ? 'opacity-40 hover:opacity-100 focus-within:opacity-100'
          : 'opacity-100'
      }`}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      {/* Left navigation & panel controls */}
      <div
        data-testid="titlebar-left-controls"
        className="flex items-center gap-1 shrink-0"
      >
        {platform === 'macos' && (
          <div
            data-testid="mac-traffic-lights-left"
            className="flex items-center gap-2 mr-2.5 pr-1"
          >
            <button
              type="button"
              data-testid="mac-btn-close"
              aria-label={t('Close window')}
              title={t('Close window')}
              onClick={() => void requestWindowClose()}
              className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E] hover:brightness-95 transition-all"
            />
            <button
              type="button"
              data-testid="mac-btn-minimize"
              aria-label={t('Minimize window')}
              title={t('Minimize window')}
              onClick={() => void clioBridge.minimizeWindow()}
              className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123] hover:brightness-95 transition-all"
            />
            <button
              type="button"
              data-testid="mac-btn-maximize"
              aria-label={t('Maximize or restore window')}
              title={t('Maximize or restore window')}
              onClick={() => void clioBridge.toggleMaximizeWindow()}
              className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29] hover:brightness-95 transition-all"
            />
          </div>
        )}

        <button
          type="button"
          data-testid="toggle-library-btn"
          aria-pressed={libraryOpen}
          title={`${t('Toggle Library')} (${formatShortcut('toggle_library', platform)})`}
          onClick={() => void toggleLibrary()}
          className={`p-1.5 rounded-[6px] transition-colors ${
            libraryOpen
              ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <PanelLeft className="w-4 h-4 stroke-[1.75]" />
        </button>

        <button
          type="button"
          data-testid="toggle-sheetlist-btn"
          aria-pressed={sheetListOpen}
          title={`${t('Toggle Sheet List')} (${formatShortcut('toggle_sheet_list', platform)})`}
          onClick={() => void toggleSheetList()}
          className={`p-1.5 rounded-[6px] transition-colors ${
            sheetListOpen
              ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Columns2 className="w-4 h-4 stroke-[1.75]" />
        </button>

        <button
          type="button"
          data-testid="toggle-concentration-btn"
          aria-pressed={concentrationMode}
          title={`${t('Toggle Concentration Mode')} (${formatShortcut('toggle_concentration', platform)})`}
          onClick={() => void toggleConcentrationMode()}
          className={`p-1.5 rounded-[6px] transition-colors ${
            concentrationMode
              ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Maximize2 className="w-4 h-4 stroke-[1.75]" />
        </button>

        <button
          type="button"
          data-testid="titlebar-bookshelf-btn"
          title={t('Bookshelf')}
          aria-label={t('Bookshelf')}
          onClick={() => useAppStore.getState().setBookshelfOpen(true)}
          className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <BookOpen className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>

      {/* Center free drag surface & quiet breadcrumb */}
      <div
        data-testid="titlebar-drag-surface"
        data-tauri-drag-region=""
        className="flex-1 h-full flex items-center justify-center px-4 min-w-0 cursor-default"
      >
        <div className="flex items-center gap-2 text-[12px] truncate pointer-events-none">
          <span className="text-[var(--ink-secondary)] font-medium">
            {rootName ?? t('Local Library')}
          </span>
          <span className="text-[var(--ink-muted)]">/</span>
          <span className="text-[var(--ink-primary)] font-medium truncate">
            {activeSheetTitle ?? t('Untitled Sheet')}
          </span>
        </div>
      </div>

      {/* Right studio actions */}
      <div
        data-testid="titlebar-right-controls"
        className="flex items-center gap-1 shrink-0"
      >
        <button
          type="button"
          data-testid="open-command-palette-btn"
          title={`${t('Command Palette')} (${formatShortcut('command_palette', platform)})`}
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <Search className="w-3.5 h-3.5 stroke-[1.75]" />
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            {formatShortcut('command_palette', platform)}
          </span>
        </button>

        <button
          type="button"
          data-testid="titlebar-export-btn"
          title={`${t('Quick Export')} (${formatShortcut('quick_export', platform)})`}
          aria-label={t('Quick Export')}
          onClick={() => void useExportStore.getState().openExport()}
          className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <Download className="w-4 h-4 stroke-[1.75]" />
        </button>

        <button
          type="button"
          data-testid="cycle-theme-btn"
          title={`${t(theme === 'light' ? 'Light' : theme === 'paper' ? 'Paper' : 'Night')}`}
          onClick={cycleTheme}
          className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <SunMoon className="w-4 h-4 stroke-[1.75]" />
        </button>

        <InspectorToggleButton />

        {platform !== 'macos' && (
          <div
            data-testid="win-controls-right"
            className="flex items-center ml-2 pl-2 border-l border-[var(--border-hairline)] gap-0.5"
          >
            <button
              type="button"
              data-testid="win-btn-minimize"
              aria-label={t('Minimize window')}
              title={t('Minimize window')}
              onClick={() => void clioBridge.minimizeWindow()}
              className="w-8 h-7 flex items-center justify-center rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Minus className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
            <button
              type="button"
              data-testid="win-btn-maximize"
              aria-label={t('Maximize or restore window')}
              title={t('Maximize or restore window')}
              onClick={() => void clioBridge.toggleMaximizeWindow()}
              className="w-8 h-7 flex items-center justify-center rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Square className="w-3 h-3 stroke-[1.75]" />
            </button>
            <button
              type="button"
              data-testid="win-btn-close"
              aria-label={t('Close window')}
              title={t('Close window')}
              onClick={() => void requestWindowClose()}
              className="w-8 h-7 flex items-center justify-center rounded-[6px] text-[var(--ink-secondary)] hover:bg-[#D9383A] hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
});
