import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  AlignCenter,
  Archive,
  BookOpen,
  Camera,
  Check,
  Columns2,
  Download,
  Eye,
  FileText,
  FileUp,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Globe,
  Heart,
  HelpCircle,
  Layers,
  LayoutGrid,
  Maximize2,
  Palette,
  PanelLeft,
  PanelRight,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  SpellCheck,
  Terminal,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import type { FolderNode } from '../../bridge/clioBridge';
import { extractSelectionForDarling } from '../../editor/editorActions';
import { triggerSplitAtCursor } from '../../editor/splitAction';
import { t } from '../../i18n';
import { formatShortcut } from '../../lib/shortcutsCatalog';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { useExportStore } from '../../store/exportStore';
import { useGlueStore } from '../../store/glueStore';
import { useInspectorStore } from '../../store/inspectorStore';
import { useSpellStore } from '../../store/spellStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import {
  getOrderedFilteredSheets,
  getOriginSubfolderLabel,
  parseScopedRelPath,
  useWorkspaceStore,
} from '../../store/workspaceStore';

interface GuidedItemProps {
  value: string;
  icon: ReactNode;
  title: string;
  description: string;
  shortcut?: string;
  active?: boolean;
  onSelect: () => void;
}

function GuidedItem({
  value,
  icon,
  title,
  description,
  shortcut,
  active,
  onSelect,
}: GuidedItemProps) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-[6px] text-[13px] font-normal normal-case tracking-normal text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
    >
      <span className="flex items-start gap-2.5 min-w-0">
        <span className="mt-0.5 text-[var(--ink-muted)] shrink-0">{icon}</span>
        <span className="flex flex-col min-w-0">
          <span className="font-medium text-[var(--ink-primary)] truncate">{title}</span>
          <span className="text-[11px] text-[var(--ink-muted)] truncate">{description}</span>
        </span>
      </span>
      <span className="flex items-center gap-2 shrink-0">
        {active && <Check className="w-4 h-4 stroke-[2] text-[var(--clio-accent)]" />}
        {shortcut && (
          <kbd className="font-mono text-[11px] text-[var(--ink-muted)]">{shortcut}</kbd>
        )}
      </span>
    </Command.Item>
  );
}

function collectFolderEntries(node: FolderNode, out: Array<{ name: string; relPath: string }>): void {
  if (node.rel_path) {
    out.push({ name: node.name, relPath: node.rel_path });
  }
  for (const child of node.children) {
    collectFolderEntries(child, out);
  }
}

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const mode = useAppStore((s) => s.commandPaletteMode);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const platform = useAppStore((s) => s.platform);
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
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);

  void locale;

  const [query, setQuery] = useState('');

  const folders = useMemo(() => {
    if (!snapshot) return [];
    const list: Array<{ name: string; relPath: string }> = [];
    collectFolderEntries(snapshot.tree, list);
    return list;
  }, [snapshot]);

  if (!open) return null;

  const runAndClose = (action: () => void) => {
    action();
    setQuery('');
    setOpen(false);
  };

  const showDocuments = Boolean(snapshot) && (mode === 'documents' || query.trim().length > 0);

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
          className="fixed left-1/2 top-[14%] z-50 w-full max-w-[580px] -translate-x-1/2 rounded-[10px] border shadow-xl overflow-hidden outline-none"
        >
          <Dialog.Title className="sr-only">{t('Command Palette')}</Dialog.Title>
          <Command
            label={t('Command Palette')}
            loop
            filter={(value, search) => {
              const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
              if (tokens.length === 0) return 1;
              const haystack = value.toLowerCase();
              return tokens.every((tok) => haystack.includes(tok)) ? 1 : 0;
            }}
            className="w-full"
          >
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
                placeholder={
                  mode === 'documents'
                    ? t('Search sheets or folders by title or keyword…')
                    : t('Type a command or search sheets and folders…')
                }
                className="w-full bg-transparent text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
              />
            </div>

            <Command.List className="max-h-[380px] overflow-y-auto p-2 space-y-2">
              <Command.Empty className="py-6 px-4 text-center space-y-3">
                <p className="text-[12px] text-[var(--ink-muted)]">
                  {t('No matching commands, sheets, or folders')}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    data-testid="command-palette-clear-btn"
                    onClick={() => setQuery('')}
                    style={{ borderColor: 'var(--border-hairline)' }}
                    className="px-2.5 py-1 rounded-[6px] border text-[11px] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    {t('Clear search')}
                  </button>
                  <button
                    type="button"
                    data-testid="command-palette-open-help-btn"
                    onClick={() =>
                      runAndClose(() => useAppStore.getState().setQuickReferenceOpen(true))
                    }
                    style={{ borderColor: 'var(--border-hairline)' }}
                    className="px-2.5 py-1 rounded-[6px] border text-[11px] text-[var(--clio-accent)] hover:bg-[var(--bg-hover)]"
                  >
                    {t('Open Quick Reference')} ({formatShortcut('quick_reference', platform)})
                  </button>
                </div>
              </Command.Empty>

              {mode === 'all' && (
                <>
                  <Command.Group
                    heading={t('Writing & Views')}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                  >
                    <GuidedItem
                      value={`${t('Preferences…')} settings language theme`}
                      icon={<SlidersHorizontal className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Preferences…')}
                      description={t(
                        'Configure interface language, visual theme, editor behavior, and backups',
                      )}
                      shortcut={formatShortcut('preferences', platform)}
                      onSelect={() =>
                        runAndClose(() => useAppStore.getState().setPreferencesOpen(true))
                      }
                    />
                    <GuidedItem
                      value={`${t('Quick Reference')} help markdown shortcuts f1`}
                      icon={<HelpCircle className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Quick Reference')}
                      description={t('Browse supported Markdown syntax and active keyboard shortcuts')}
                      shortcut={formatShortcut('quick_reference', platform)}
                      onSelect={() =>
                        runAndClose(() => useAppStore.getState().setQuickReferenceOpen(true))
                      }
                    />
                    <GuidedItem
                      value={`${t('Continuous View')} ${t('Edit group in Continuous View')} vista continua`}
                      icon={<Layers className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Edit group in Continuous View')}
                      description={t(
                        'Joins several sheets from the active folder into one editable stream without merging files',
                      )}
                      onSelect={() =>
                        runAndClose(() => {
                          const ws = useWorkspaceStore.getState();
                          const visible = getOrderedFilteredSheets(ws);
                          if (visible.length > 0) {
                            const sel = ws.selectedFolderRelPath;
                            const selParsed = sel ? parseScopedRelPath(sel) : null;
                            const title = selParsed
                              ? selParsed.innerRel ||
                                ws.mountedRoots.find((r) => r.root_id === selParsed.rootId)
                                  ?.root_name ||
                                t('All Sheets')
                              : (sel ?? t('All Sheets'));
                            void useGlueStore
                              .getState()
                              .openGlue(
                                visible.map((s) => s.rel_path),
                                title,
                              );
                          }
                        })
                      }
                    />
                    <GuidedItem
                      value={`${t('Split sheet at cursor')} dividir hoja`}
                      icon={<Scissors className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Split sheet at cursor')}
                      description={t(
                        'Splits the active sheet at the cursor position into two sequential sheets',
                      )}
                      shortcut={formatShortcut('split_sheet', platform)}
                      onSelect={() => runAndClose(() => void triggerSplitAtCursor())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Card Board View')} tablero tarjetas`}
                      icon={<LayoutGrid className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Card Board View')}
                      description={t(
                        'Organize scenes visually as synopsis cards in a grid',
                      )}
                      onSelect={() =>
                        runAndClose(() => useWorkbenchViewStore.getState().toggleCorkboard())
                      }
                    />
                    <GuidedItem
                      value={`${t('Toggle Split View')} vista dividida`}
                      icon={<Columns2 className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Split View')}
                      description={t(
                        'Open a secondary reference sheet side by side with your active draft',
                      )}
                      shortcut={formatShortcut('toggle_split_view', platform)}
                      onSelect={() =>
                        runAndClose(() => void useWorkbenchViewStore.getState().toggleSplitView())
                      }
                    />
                    <GuidedItem
                      value={`${t('Save Version')} snapshot version`}
                      icon={<Camera className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Save Version')}
                      description={t(
                        'Creates a restorable point-in-time copy of the current sheet',
                      )}
                      shortcut={formatShortcut('save_snapshot', platform)}
                      onSelect={() =>
                        runAndClose(() => {
                          const rel = useEditorStore.getState().relPath;
                          if (rel) void useInspectorStore.getState().takeManualSnapshot(rel);
                        })
                      }
                    />
                    <GuidedItem
                      value={`${t('Save to Saved Clippings')} recortes guardados`}
                      icon={<Heart className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Save to Saved Clippings')}
                      description={t(
                        'Moves the selected text to your clippings tray so you never lose deleted passages',
                      )}
                      onSelect={() =>
                        runAndClose(() => {
                          const rel = useEditorStore.getState().relPath ?? '';
                          const extracted = extractSelectionForDarling();
                          void useInspectorStore.getState().stashDarling(rel, extracted ?? '');
                        })
                      }
                    />
                    <GuidedItem
                      value={`${t('Quick Export')} pdf epub docx html rtf markdown`}
                      icon={<Download className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Quick Export')}
                      description={t(
                        'Preview and export your sheet or folder to PDF, DOCX, EPUB, HTML, RTF, or Markdown',
                      )}
                      shortcut={formatShortcut('quick_export', platform)}
                      onSelect={() =>
                        runAndClose(() => void useExportStore.getState().openExport())
                      }
                    />
                    <GuidedItem
                      value={`${t('Check Spelling')} spellcheck ortografia`}
                      icon={<SpellCheck className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Check Spelling')}
                      description={t(
                        'Run an on-demand offline spelling check across the active sheet',
                      )}
                      shortcut={formatShortcut('spellcheck', platform)}
                      onSelect={() =>
                        runAndClose(() => void useSpellStore.getState().runSpellCheck())
                      }
                    />
                  </Command.Group>

                  <Command.Group
                    heading={t('Library')}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                  >
                    <GuidedItem
                      value={`${t('Bookshelf')} estanteria proyectos`}
                      icon={<BookOpen className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Bookshelf')}
                      description={t(
                        'Manage folders in this session or add recent folders from your computer',
                      )}
                      onSelect={() =>
                        runAndClose(() => useAppStore.getState().setBookshelfOpen(true))
                      }
                    />
                    <GuidedItem
                      value={`${t('Add Folder to Session…')} mount`}
                      icon={<FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Add Folder to Session…')}
                      description={t(
                        'Mount an additional folder alongside your active folders in this session',
                      )}
                      onSelect={() =>
                        runAndClose(() => void useWorkspaceStore.getState().pickAndMountFolder())
                      }
                    />
                    <GuidedItem
                      value={`${t('Open Folder…')} workspace`}
                      icon={<FolderOpen className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Open Folder…')}
                      description={t('Open a local folder as your active writing workspace')}
                      onSelect={() =>
                        runAndClose(() => void useWorkspaceStore.getState().pickAndOpenWorkspace())
                      }
                    />
                    <GuidedItem
                      value={`${t('Backup Now (.zip)')} respaldo`}
                      icon={<Archive className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Backup Now (.zip)')}
                      description={t(
                        'Creates a compressed safety backup of your writing sheets',
                      )}
                      onSelect={() =>
                        runAndClose(() => void useWorkspaceStore.getState().createBackupNow())
                      }
                    />
                    <GuidedItem
                      value={`${t('Import Manuscripts…')} docx txt md`}
                      icon={<FileUp className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Import Manuscripts…')}
                      description={t('Import DOCX, TXT, or Markdown files into the active folder')}
                      onSelect={() =>
                        runAndClose(
                          () => void useWorkspaceStore.getState().importManuscriptFilesInteractive(),
                        )
                      }
                    />
                    <GuidedItem
                      value={`${t('Import NEO Library…')} migrar`}
                      icon={<FolderInput className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Import NEO Library…')}
                      description={t('Migrate an existing NEO library folder into Clio')}
                      onSelect={() =>
                        runAndClose(
                          () => void useWorkspaceStore.getState().importNeoLibraryInteractive(),
                        )
                      }
                    />
                    <GuidedItem
                      value={`${t('Toggle Library')} biblioteca`}
                      icon={<PanelLeft className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Library')}
                      description={t('Show or hide the left folders and filters sidebar')}
                      shortcut={formatShortcut('toggle_library', platform)}
                      onSelect={() => runAndClose(() => void toggleLibrary())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Sheet List')} hojas`}
                      icon={<Columns2 className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Sheet List')}
                      description={t('Show or hide the middle sheets list column')}
                      shortcut={formatShortcut('toggle_sheet_list', platform)}
                      onSelect={() => runAndClose(() => void toggleSheetList())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Concentration Mode')} concentracion`}
                      icon={<Maximize2 className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Concentration Mode')}
                      description={t('Hide side panels to focus exclusively on your draft')}
                      shortcut={formatShortcut('toggle_concentration', platform)}
                      onSelect={() => runAndClose(() => void toggleConcentrationMode())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Inspector')} inspector`}
                      icon={<PanelRight className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Inspector')}
                      description={t(
                        'Show or hide goals, notes, keywords, and saved versions',
                      )}
                      shortcut={formatShortcut('toggle_inspector', platform)}
                      onSelect={() => runAndClose(() => void toggleInspector())}
                    />
                  </Command.Group>

                  <Command.Group
                    heading={t('Editor')}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                  >
                    <GuidedItem
                      value={`${t('Toggle Typewriter Mode')} typewriter`}
                      icon={<AlignCenter className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Typewriter Mode')}
                      description={t('Keep the active writing line vertically centered')}
                      active={editor.typewriter_mode}
                      onSelect={() => runAndClose(() => void toggleTypewriterMode())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Smart Typography')} quotes dashes`}
                      icon={<Sparkles className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Smart Typography')}
                      description={t(
                        'Automatically convert quotes, dashes, and ellipses to match your language',
                      )}
                      active={editor.smart_typography}
                      onSelect={() => runAndClose(() => void toggleSmartTypography())}
                    />
                    <GuidedItem
                      value={`${t('Toggle Vim Mode')} vim`}
                      icon={<Terminal className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Toggle Vim Mode')}
                      description={t('Enable or disable Vim modal keybindings in the editor')}
                      active={editor.vim_mode}
                      onSelect={() => runAndClose(() => void toggleVimMode())}
                    />
                    {(['off', 'paragraph', 'sentence'] as const).map((focusMode) => {
                      const label =
                        focusMode === 'off'
                          ? 'Focus Mode: Off'
                          : focusMode === 'paragraph'
                            ? 'Focus Mode: Paragraph'
                            : 'Focus Mode: Sentence';
                      return (
                        <GuidedItem
                          key={focusMode}
                          value={`${t(label)} focus`}
                          icon={<Eye className="w-3.5 h-3.5 stroke-[1.75]" />}
                          title={t(label)}
                          description={t('Dim surrounding text to highlight what you are writing')}
                          active={editor.focus_mode === focusMode}
                          onSelect={() => runAndClose(() => void setFocusMode(focusMode))}
                        />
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
                        <GuidedItem
                          key={width}
                          value={`${t(label)} width`}
                          icon={<Type className="w-3.5 h-3.5 stroke-[1.75]" />}
                          title={t(label)}
                          description={t('Adjust the maximum reading and writing column width')}
                          active={editor.page_width === width}
                          onSelect={() => runAndClose(() => void setPageWidth(width))}
                        />
                      );
                    })}
                    <GuidedItem
                      value={`${t('Editor Zoom In')} zoom`}
                      icon={<ZoomIn className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Editor Zoom In')}
                      description={t('Increase editor font size without changing exported output')}
                      shortcut={formatShortcut('editor_zoom_in', platform)}
                      onSelect={() =>
                        runAndClose(() => void useAppStore.getState().adjustEditorZoom(10))
                      }
                    />
                    <GuidedItem
                      value={`${t('Editor Zoom Out')} zoom`}
                      icon={<ZoomOut className="w-3.5 h-3.5 stroke-[1.75]" />}
                      title={t('Editor Zoom Out')}
                      description={t('Decrease editor font size')}
                      shortcut={formatShortcut('editor_zoom_out', platform)}
                      onSelect={() =>
                        runAndClose(() => void useAppStore.getState().adjustEditorZoom(-10))
                      }
                    />
                  </Command.Group>

                  <Command.Group
                    heading={t('Theme')}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                  >
                    {(['light', 'paper', 'night'] as const).map((tMode) => {
                      const label =
                        tMode === 'light' ? 'Light' : tMode === 'paper' ? 'Paper' : 'Night';
                      return (
                        <GuidedItem
                          key={tMode}
                          value={`${t('Theme')} ${t(label)} ${label}`}
                          icon={<Palette className="w-3.5 h-3.5 stroke-[1.75]" />}
                          title={t(label)}
                          description={t('Switch the studio visual appearance')}
                          active={theme === tMode}
                          onSelect={() => runAndClose(() => void setTheme(tMode))}
                        />
                      );
                    })}
                  </Command.Group>

                  <Command.Group
                    heading={t('Interface Language')}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                  >
                    {availableLanguages.map((lang) => (
                      <GuidedItem
                        key={lang.code}
                        value={`${t('Interface Language')} ${lang.native_name} ${lang.code}`}
                        icon={<Globe className="w-3.5 h-3.5 stroke-[1.75]" />}
                        title={lang.native_name}
                        description={t('Switch the interface language immediately')}
                        active={locale === lang.code}
                        onSelect={() => runAndClose(() => void setLocale(lang.code))}
                      />
                    ))}
                  </Command.Group>
                </>
              )}

              {showDocuments && snapshot && snapshot.sheets.length > 0 && (
                <Command.Group
                  heading={t('Sheets')}
                  className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                >
                  {snapshot.sheets.slice(0, 40).map((sheet) => {
                    const origin = getOriginSubfolderLabel(
                      sheet.folder_rel_path,
                      null,
                      mountedRoots,
                    );
                    const tags = (sheet.metadata.keywords ?? []).join(' ');
                    return (
                      <Command.Item
                        key={sheet.rel_path}
                        value={`sheet ${sheet.title} ${sheet.file_name} ${tags} ${origin ?? ''}`}
                        onSelect={() =>
                          runAndClose(
                            () => void useWorkspaceStore.getState().selectSheet(sheet.rel_path),
                          )
                        }
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)] shrink-0" />
                          <span className="truncate">{sheet.title}</span>
                        </span>
                        {origin && (
                          <span className="text-[11px] font-mono text-[var(--ink-muted)] truncate max-w-[180px] shrink-0">
                            {origin}
                          </span>
                        )}
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              )}

              {showDocuments && folders.length > 0 && (
                <Command.Group
                  heading={t('Folders')}
                  className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1"
                >
                  {folders.slice(0, 30).map((folder) => (
                    <Command.Item
                      key={folder.relPath}
                      value={`folder ${folder.name} ${folder.relPath}`}
                      onSelect={() =>
                        runAndClose(
                          () => void useWorkspaceStore.getState().selectFolder(folder.relPath),
                        )
                      }
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] text-[13px] text-[var(--ink-primary)] cursor-pointer data-[selected=true]:bg-[var(--bg-active)]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Folder className="w-4 h-4 stroke-[1.75] text-[var(--ink-secondary)] shrink-0" />
                        <span className="truncate">{folder.name}</span>
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
