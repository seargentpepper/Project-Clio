import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { type KeyboardEvent, memo, useCallback, useRef, useState } from 'react';
import {
  applyEditorBlockStyle,
  applyEditorHeading,
  extractSelectionForDarling,
  insertEditorElement,
  openEditorSearch,
  pastePlainTextToEditor,
  redoEditor,
  toggleEditorInlineFormat,
  toggleEditorList,
  undoEditor,
} from '../../editor/editorActions';
import { triggerSplitAtCursor } from '../../editor/splitAction';
import { t } from '../../i18n';
import { formatShortcut, type ShortcutId } from '../../lib/shortcutsCatalog';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { useExportStore } from '../../store/exportStore';
import { useGlueStore } from '../../store/glueStore';
import { useInspectorStore } from '../../store/inspectorStore';
import { useSpellStore } from '../../store/spellStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import {
  getOrderedFilteredSheets,
  parseScopedRelPath,
  useWorkspaceStore,
} from '../../store/workspaceStore';

type TopMenuKey = 'file' | 'edit' | 'markup' | 'view' | 'project' | 'help';

const MENU_ORDER: TopMenuKey[] = ['file', 'edit', 'markup', 'view', 'project', 'help'];

interface MenuItemRowProps {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  testId?: string;
  onSelect: () => void;
}

function MenuItemRow({
  label,
  shortcut,
  disabled = false,
  checked,
  testId,
  onSelect,
}: MenuItemRowProps) {
  return (
    <DropdownMenu.Item
      data-testid={testId}
      disabled={disabled}
      onSelect={onSelect}
      className="flex items-center justify-between gap-6 px-2.5 py-1.5 rounded-[5px] text-[12px] text-[var(--ink-primary)] outline-none cursor-pointer select-none data-[highlighted]:bg-[var(--bg-active)] data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
    >
      <span className="flex items-center gap-2">
        <span className="w-3 text-[11px] text-[var(--clio-accent)]">
          {checked ? '✓' : ''}
        </span>
        <span>{label}</span>
      </span>
      {shortcut && (
        <kbd className="font-mono text-[11px] text-[var(--ink-muted)] shrink-0">
          {shortcut}
        </kbd>
      )}
    </DropdownMenu.Item>
  );
}

function MenuSeparator() {
  return (
    <DropdownMenu.Separator
      style={{ backgroundColor: 'var(--border-hairline)' }}
      className="my-1 h-px"
    />
  );
}

export const MenuBar = memo(function MenuBar() {
  const platform = useAppStore((s) => s.platform);
  const locale = useAppStore((s) => s.locale);

  void locale;

  const [openMenu, setOpenMenu] = useState<TopMenuKey | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const sc = useCallback(
    (id: ShortcutId) => formatShortcut(id, platform),
    [platform],
  );

  const moveFocus = useCallback(
    (delta: number, alsoOpen: boolean) => {
      const next = (focusedIndex + delta + MENU_ORDER.length) % MENU_ORDER.length;
      setFocusedIndex(next);
      const key = MENU_ORDER[next];
      if (alsoOpen) {
        setOpenMenu(key);
      } else {
        triggerRefs.current[next]?.focus();
      }
    },
    [focusedIndex],
  );

  const handleTriggerKeyDown = (index: number, key: TopMenuKey, e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocus(1, openMenu !== null);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocus(-1, openMenu !== null);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setFocusedIndex(index);
      setOpenMenu(key);
    }
  };

  const handleContentKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocus(1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocus(-1, true);
    }
  };

  const menuLabels: Record<TopMenuKey, string> = {
    file: t('File'),
    edit: t('Edit'),
    markup: t('Markup'),
    view: t('View'),
    project: t('Project'),
    help: t('Help'),
  };

  const renderMenuItems = (key: TopMenuKey) => {
    const appState = useAppStore.getState();
    const { theme, layout, editor } = appState;
    const { relPath, readOnly } = useEditorStore.getState();
    const wsState = useWorkspaceStore.getState();
    const { mountedRoots, snapshot, activeRootId, selectedFolderRelPath } = wsState;
    const wbState = useWorkbenchViewStore.getState();
    const corkboardOpen = wbState.corkboardOpen;
    const splitOpen = wbState.splitViewOpen;
    const glueActive = useGlueStore.getState().active;

    const hasWorkspace = mountedRoots.length > 0 || Boolean(snapshot);
    const hasActiveSheet = Boolean(relPath);
    const canEditSheet = hasActiveSheet && !readOnly;
    const parsed = selectedFolderRelPath ? parseScopedRelPath(selectedFolderRelPath) : null;
    const activeRootToRelease = parsed
      ? parsed.rootId
      : (activeRootId ?? mountedRoots[0]?.root_id ?? null);

    if (key === 'file') {
      return (
        <>
          <MenuItemRow
            testId="menubar-item-new-sheet"
            label={t('New Sheet')}
            shortcut={sc('new_sheet')}
            disabled={!hasWorkspace}
            onSelect={() =>
              void useWorkspaceStore
                .getState()
                .createSheet(
                  selectedFolderRelPath ??
                    (mountedRoots[0]?.root_id ? `root::${mountedRoots[0].root_id}::` : ''),
                  t('Untitled Sheet'),
                )
            }
          />
          <MenuItemRow
            testId="menubar-item-new-folder"
            label={t('New Folder')}
            shortcut={sc('new_folder')}
            disabled={!hasWorkspace}
            onSelect={() => {
              const name = window.prompt(t('New Folder'));
              if (name?.trim()) {
                void useWorkspaceStore
                  .getState()
                  .createFolder(
                    selectedFolderRelPath ??
                      (mountedRoots[0]?.root_id ? `root::${mountedRoots[0].root_id}::` : ''),
                    name.trim(),
                  );
              }
            }}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Bookshelf')}
            onSelect={() => useAppStore.getState().setBookshelfOpen(true)}
          />
          <MenuItemRow
            label={t('Add Folder to Session…')}
            onSelect={() => void useWorkspaceStore.getState().pickAndMountFolder()}
          />
          <MenuItemRow
            label={t('Release from session')}
            disabled={!activeRootToRelease}
            onSelect={() => {
              if (activeRootToRelease) {
                void useWorkspaceStore.getState().unmountFolder(activeRootToRelease);
              }
            }}
          />
          <MenuItemRow
            label={t('Quick Open…')}
            shortcut={sc('open_quick')}
            onSelect={() => useAppStore.getState().openCommandPalette('documents')}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Save')}
            shortcut={sc('save')}
            disabled={!canEditSheet}
            onSelect={() => {
              void useEditorStore.getState().flushActiveSheet();
              void useGlueStore.getState().flushAllDirty();
              void useWorkbenchViewStore.getState().flushSecondarySheet();
            }}
          />
          <MenuItemRow
            testId="menubar-item-save-snapshot"
            label={t('Save Version')}
            shortcut={sc('save_snapshot')}
            disabled={!hasActiveSheet}
            onSelect={() => {
              if (relPath) void useInspectorStore.getState().takeManualSnapshot(relPath);
            }}
          />
          <MenuItemRow
            label={t('Quick Export')}
            shortcut={sc('quick_export')}
            disabled={!hasWorkspace}
            onSelect={() => void useExportStore.getState().openExport()}
          />
          <MenuItemRow
            label={t('Import Manuscripts…')}
            onSelect={() => void useWorkspaceStore.getState().importManuscriptFilesInteractive()}
          />
          <MenuItemRow
            label={t('Import NEO Library…')}
            onSelect={() => void useWorkspaceStore.getState().importNeoLibraryInteractive()}
          />
          <MenuItemRow
            label={t('Backup Now (.zip)')}
            disabled={!hasWorkspace}
            onSelect={() => void useWorkspaceStore.getState().createBackupNow()}
          />
          <MenuSeparator />
          <MenuItemRow
            testId="menubar-item-preferences"
            label={t('Preferences…')}
            shortcut={sc('preferences')}
            onSelect={() => useAppStore.getState().setPreferencesOpen(true)}
          />
        </>
      );
    }

    if (key === 'edit') {
      return (
        <>
          <MenuItemRow
            label={t('Undo')}
            shortcut={sc('undo')}
            disabled={!canEditSheet}
            onSelect={() => void undoEditor()}
          />
          <MenuItemRow
            label={t('Redo')}
            shortcut={sc('redo')}
            disabled={!canEditSheet}
            onSelect={() => void redoEditor()}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Paste Plain Text')}
            disabled={!canEditSheet}
            onSelect={() => void pastePlainTextToEditor()}
          />
          <MenuItemRow
            label={t('Find in Sheet…')}
            shortcut={sc('find_in_sheet')}
            disabled={!hasActiveSheet}
            onSelect={() => void openEditorSearch()}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Split sheet at cursor')}
            shortcut={sc('split_sheet')}
            disabled={!canEditSheet}
            onSelect={() => void triggerSplitAtCursor()}
          />
          <MenuItemRow
            label={t('Save to Saved Clippings')}
            disabled={!canEditSheet}
            onSelect={() => {
              const targetRel = useEditorStore.getState().relPath ?? '';
              const extracted = extractSelectionForDarling() ?? '';
              void useInspectorStore.getState().stashDarling(targetRel, extracted);
            }}
          />
          <MenuItemRow
            label={t('Check Spelling')}
            shortcut={sc('spellcheck')}
            disabled={!hasActiveSheet}
            onSelect={() => void useSpellStore.getState().runSpellCheck()}
          />
        </>
      );
    }

    if (key === 'markup') {
      return (
        <>
          {([1, 2, 3, 4, 5, 6] as const).map((lvl) => (
            <MenuItemRow
              key={lvl}
              label={`${t('Heading')} ${lvl}`}
              disabled={!canEditSheet}
              onSelect={() => void applyEditorHeading(lvl)}
            />
          ))}
          <MenuSeparator />
          <MenuItemRow
            label={t('Bold')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorInlineFormat('bold')}
          />
          <MenuItemRow
            label={t('Italic')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorInlineFormat('italic')}
          />
          <MenuItemRow
            label={t('Highlight')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorInlineFormat('highlight')}
          />
          <MenuItemRow
            label={t('Strikethrough')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorInlineFormat('strike')}
          />
          <MenuItemRow
            label={t('Inline Code')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorInlineFormat('code')}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Bulleted List')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorList('bullet')}
          />
          <MenuItemRow
            label={t('Numbered List')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorList('ordered')}
          />
          <MenuItemRow
            label={t('Task List')}
            disabled={!canEditSheet}
            onSelect={() => void toggleEditorList('task')}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Blockquote')}
            disabled={!canEditSheet}
            onSelect={() => void applyEditorBlockStyle('quote')}
          />
          <MenuItemRow
            label={t('Code Block')}
            disabled={!canEditSheet}
            onSelect={() => void applyEditorBlockStyle('codeblock')}
          />
          <MenuItemRow
            label={t('Horizontal Rule')}
            disabled={!canEditSheet}
            onSelect={() => void applyEditorBlockStyle('hr')}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Insert Link')}
            disabled={!canEditSheet}
            onSelect={() => void insertEditorElement('link')}
          />
          <MenuItemRow
            label={t('Insert Image')}
            disabled={!canEditSheet}
            onSelect={() => void insertEditorElement('image')}
          />
          <MenuItemRow
            label={t('Insert Footnote')}
            disabled={!canEditSheet}
            onSelect={() => void insertEditorElement('footnote')}
          />
          <MenuItemRow
            label={t('Insert Private Comment')}
            disabled={!canEditSheet}
            onSelect={() => void insertEditorElement('comment')}
          />
          <MenuItemRow
            label={t('Insert Table')}
            disabled={!canEditSheet}
            onSelect={() => void insertEditorElement('table')}
          />
        </>
      );
    }

    if (key === 'view') {
      return (
        <>
          <MenuItemRow
            label={t('Toggle Library')}
            shortcut={sc('toggle_library')}
            checked={layout.library_open}
            onSelect={() => void useAppStore.getState().toggleLibrary()}
          />
          <MenuItemRow
            label={t('Toggle Sheet List')}
            shortcut={sc('toggle_sheet_list')}
            checked={layout.sheet_list_open}
            onSelect={() => void useAppStore.getState().toggleSheetList()}
          />
          <MenuItemRow
            label={t('Toggle Concentration Mode')}
            shortcut={sc('toggle_concentration')}
            checked={layout.concentration_mode}
            onSelect={() => void useAppStore.getState().toggleConcentrationMode()}
          />
          <MenuItemRow
            label={t('Toggle Inspector')}
            shortcut={sc('toggle_inspector')}
            checked={layout.inspector_open}
            onSelect={() => void useAppStore.getState().toggleInspector()}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Toggle Continuous View')}
            checked={glueActive}
            disabled={!hasWorkspace}
            onSelect={() => {
              const ws = useWorkspaceStore.getState();
              if (useGlueStore.getState().active) {
                void useGlueStore.getState().exitGlue();
                return;
              }
              const visible = getOrderedFilteredSheets(ws);
              if (visible.length > 0) {
                void useGlueStore.getState().openGlue(
                  visible.map((s) => s.rel_path),
                  t('Continuous View'),
                );
              }
            }}
          />
          <MenuItemRow
            label={t('Toggle Card Board View')}
            checked={corkboardOpen}
            onSelect={() => useWorkbenchViewStore.getState().toggleCorkboard()}
          />
          <MenuItemRow
            label={t('Toggle Split View')}
            shortcut={sc('toggle_split_view')}
            checked={splitOpen}
            onSelect={() => void useWorkbenchViewStore.getState().toggleSplitView()}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Toggle Typewriter Mode')}
            checked={editor.typewriter_mode}
            onSelect={() => void useAppStore.getState().toggleTypewriterMode()}
          />
          <MenuItemRow
            label={t('Focus Mode: Paragraph')}
            checked={editor.focus_mode === 'paragraph'}
            onSelect={() =>
              void useAppStore
                .getState()
                .setFocusMode(editor.focus_mode === 'paragraph' ? 'off' : 'paragraph')
            }
          />
          <MenuSeparator />
          <MenuItemRow
            label={`${t('Theme')}: ${t('Light')}`}
            checked={theme === 'light'}
            onSelect={() => void useAppStore.getState().setTheme('light')}
          />
          <MenuItemRow
            label={`${t('Theme')}: ${t('Paper')}`}
            checked={theme === 'paper'}
            onSelect={() => void useAppStore.getState().setTheme('paper')}
          />
          <MenuItemRow
            label={`${t('Theme')}: ${t('Night')}`}
            checked={theme === 'night'}
            onSelect={() => void useAppStore.getState().setTheme('night')}
          />
          <MenuSeparator />
          <MenuItemRow
            label={t('Editor Zoom In')}
            shortcut={sc('editor_zoom_in')}
            onSelect={() => void useAppStore.getState().adjustEditorZoom(10)}
          />
          <MenuItemRow
            label={t('Editor Zoom Out')}
            shortcut={sc('editor_zoom_out')}
            onSelect={() => void useAppStore.getState().adjustEditorZoom(-10)}
          />
          <MenuItemRow
            label={t('Reset Editor Zoom')}
            shortcut={sc('editor_zoom_reset')}
            onSelect={() => void useAppStore.getState().resetEditorZoom()}
          />
        </>
      );
    }

    if (key === 'project') {
      return (
        <>
          <MenuItemRow
            label={t('Command Palette')}
            shortcut={sc('command_palette')}
            onSelect={() => useAppStore.getState().openCommandPalette('all')}
          />
          <MenuItemRow
            label={t('Smart Filters')}
            disabled={!hasWorkspace}
            onSelect={() => {
              if (!useAppStore.getState().layout.library_open) {
                void useAppStore.getState().toggleLibrary();
              }
              requestAnimationFrame(() => {
                document
                  .querySelector<HTMLButtonElement>('[data-testid="new-smart-filter-btn"]')
                  ?.click();
              });
            }}
          />
          <MenuItemRow
            label={t('Saved Clippings')}
            disabled={!hasWorkspace}
            onSelect={() =>
              useInspectorStore
                .getState()
                .setDarlingsOpen(!useInspectorStore.getState().darlingsOpen)
            }
          />
          <MenuItemRow
            label={t('Goal Progress')}
            onSelect={() => {
              if (!useAppStore.getState().layout.inspector_open) {
                void useAppStore.getState().toggleInspector();
              }
            }}
          />
        </>
      );
    }

    return (
      <>
        <MenuItemRow
          testId="menubar-item-quick-reference"
          label={t('Quick Reference')}
          shortcut={sc('quick_reference')}
          onSelect={() => useAppStore.getState().setQuickReferenceOpen(true)}
        />
        <MenuItemRow
          testId="menubar-item-about"
          label={t('About Clio')}
          onSelect={() => useAppStore.getState().setAboutOpen(true)}
        />
      </>
    );
  };

  return (
    <nav
      data-testid="clio-menubar"
      role="menubar"
      aria-label={t('Application Menu')}
      style={{
        height: '28px',
        backgroundColor: 'var(--bg-titlebar)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-b flex items-center gap-0.5 px-3 select-none shrink-0 z-20"
    >
      {MENU_ORDER.map((key, index) => (
        <DropdownMenu.Root
          key={key}
          open={openMenu === key}
          onOpenChange={(nextOpen) => {
            setOpenMenu(nextOpen ? key : null);
            if (nextOpen) setFocusedIndex(index);
          }}
        >
          <DropdownMenu.Trigger asChild>
            <button
              ref={(el) => {
                triggerRefs.current[index] = el;
              }}
              type="button"
              role="menuitem"
              data-testid={`menubar-trigger-${key}`}
              tabIndex={focusedIndex === index ? 0 : -1}
              onKeyDown={(e) => handleTriggerKeyDown(index, key, e)}
              className={`px-2.5 py-0.5 rounded-[5px] text-[12px] font-medium transition-colors whitespace-nowrap outline-none ${
                openMenu === key
                  ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {menuLabels[key]}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            {openMenu === key && (
              <DropdownMenu.Content
                align="start"
                sideOffset={2}
                onKeyDown={handleContentKeyDown}
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
                className="z-50 min-w-[230px] max-h-[70vh] overflow-y-auto rounded-[8px] border p-1 shadow-lg outline-none"
              >
                {renderMenuItems(key)}
              </DropdownMenu.Content>
            )}
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ))}
    </nav>
  );
});
