import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { memo, useCallback, useEffect } from 'react';
import { toast, Toaster } from 'sonner';
import { clioBridge, type FolderNode } from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { bindGlobalShortcuts } from '../../lib/shortcuts';
import {
  DEFAULT_LIBRARY_WIDTH,
  DEFAULT_SHEET_LIST_WIDTH,
  MAX_LIBRARY_WIDTH,
  MAX_SHEET_LIST_WIDTH,
  MIN_LIBRARY_WIDTH,
  MIN_SHEET_LIST_WIDTH,
  useAppStore,
} from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { useGlueStore } from '../../store/glueStore';
import { useInspectorStore } from '../../store/inspectorStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import { parseScopedRelPath, useWorkspaceStore } from '../../store/workspaceStore';
import { BookshelfOverlay } from '../bookshelf/BookshelfOverlay';
import { CommandPalette } from '../command/CommandPalette';
import { QuickExportPopover } from '../export/QuickExportPopover';
import { AboutClioModal, QuickReferenceModal } from '../help/QuickReferenceModal';
import { PreferencesModal } from '../preferences/PreferencesModal';
import { ColumnResizeHandle } from './ColumnResizeHandle';
import { DarlingsPane } from './DarlingsPane';
import { EditorStage } from './EditorStage';
import { InspectorDrawer } from './InspectorDrawer';
import { LibrarySidebar } from './LibrarySidebar';
import { MenuBar } from './MenuBar';
import { SheetListPane } from './SheetListPane';
import { TitleBar } from './TitleBar';
import { UnsavedCloseDialog } from './UnsavedCloseDialog';

function findFolderNode(root: FolderNode, relPath: string): FolderNode | null {
  if (root.rel_path === relPath) return root;
  for (const child of root.children) {
    const found = findFolderNode(child, relPath);
    if (found) return found;
  }
  return null;
}

export function handleWorkbenchDragEnd(event: DragEndEvent): void {
  const { active, over } = event;
  if (!over || active.id === over.id) return;

  const activeData = active.data.current as Record<string, unknown> | undefined;
  const overData = over.data.current as Record<string, unknown> | undefined;
  if (!activeData || !overData) return;

  const ws = useWorkspaceStore.getState();
  const snapshot = ws.snapshot;
  if (!snapshot) return;

  // 1. Sheet dropped onto a folder (or workspace root) -> Move between folders
  if (
    activeData.kind === 'sheet' &&
    (overData.kind === 'folder' || overData.kind === 'folder-root')
  ) {
    const sourceRelPath = String(activeData.relPath ?? '');
    const targetFolderRelPath = String(overData.relPath ?? '');
    const srcParsed = parseScopedRelPath(sourceRelPath);
    const dstParsed = parseScopedRelPath(targetFolderRelPath);
    if (srcParsed && dstParsed && srcParsed.rootId !== dstParsed.rootId) {
      toast.info(t('Cannot move sheets between different mounted folders'), { duration: 3500 });
      return;
    }
    if (sourceRelPath && activeData.folderRelPath !== targetFolderRelPath) {
      void ws.moveSheetToFolder(sourceRelPath, targetFolderRelPath);
    }
    return;
  }

  // 2. Sheet reordered over another sheet in the same folder
  if (activeData.kind === 'sheet' && overData.kind === 'sheet') {
    const folderRelPath = String(activeData.folderRelPath ?? '');
    if (folderRelPath !== String(overData.folderRelPath ?? '')) return;

    const currentRule = ws.sortRulesByFolder[folderRelPath] ?? 'manual';
    if (currentRule !== 'manual') {
      toast.info(t('Switch to Manual order to drag-reorder sheets'), { duration: 3000 });
      return;
    }

    const folderSheets = snapshot.sheets.filter((s) => s.folder_rel_path === folderRelPath);
    const oldIdx = folderSheets.findIndex((s) => s.rel_path === activeData.relPath);
    const newIdx = folderSheets.findIndex((s) => s.rel_path === overData.relPath);
    if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx) return;

    const reorderedSheets = arrayMove(folderSheets, oldIdx, newIdx).map((s) => s.file_name);
    const folderNode = findFolderNode(snapshot.tree, folderRelPath);
    const childFolders = folderNode ? folderNode.children.map((c) => c.name) : [];
    void ws.reorderFolderEntries(folderRelPath, [...childFolders, ...reorderedSheets]);
    return;
  }

  // 3. Subfolder reordered within the same parent folder
  if (activeData.kind === 'folder' && overData.kind === 'folder') {
    const parentRelPath = String(activeData.parentRelPath ?? '');
    if (parentRelPath !== String(overData.parentRelPath ?? '')) return;

    const parentNode = findFolderNode(snapshot.tree, parentRelPath);
    if (!parentNode) return;
    const oldIdx = parentNode.children.findIndex((c) => c.rel_path === activeData.relPath);
    const newIdx = parentNode.children.findIndex((c) => c.rel_path === overData.relPath);
    if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx) return;

    const reorderedFolders = arrayMove(parentNode.children, oldIdx, newIdx).map((c) => c.name);
    const siblingSheets = snapshot.sheets
      .filter((s) => s.folder_rel_path === parentRelPath)
      .map((s) => s.file_name);
    void ws.reorderFolderEntries(parentRelPath, [...reorderedFolders, ...siblingSheets]);
  }
}

const LibrarySlot = memo(function LibrarySlot() {
  const libraryOpen = useAppStore((s) => s.layout.library_open);
  const libraryWidth = useAppStore((s) => s.layout.library_width ?? DEFAULT_LIBRARY_WIDTH);
  const setLibraryWidth = useAppStore((s) => s.setLibraryWidth);
  const handleResize = useCallback(
    (w: number, persist: boolean) => {
      void setLibraryWidth(w, persist);
    },
    [setLibraryWidth],
  );
  return (
    <div hidden={!libraryOpen} className="h-full flex shrink-0">
      <LibrarySidebar />
      <ColumnResizeHandle
        testId="resize-library-handle"
        label="Resize Library sidebar"
        currentWidth={libraryWidth}
        minWidth={MIN_LIBRARY_WIDTH}
        maxWidth={MAX_LIBRARY_WIDTH}
        onResize={handleResize}
      />
    </div>
  );
});

const SheetListSlot = memo(function SheetListSlot() {
  const sheetListOpen = useAppStore((s) => s.layout.sheet_list_open);
  const sheetListWidth = useAppStore((s) => s.layout.sheet_list_width ?? DEFAULT_SHEET_LIST_WIDTH);
  const setSheetListWidth = useAppStore((s) => s.setSheetListWidth);
  const darlingsOpen = useInspectorStore((s) => s.darlingsOpen);
  const handleResize = useCallback(
    (w: number, persist: boolean) => {
      void setSheetListWidth(w, persist);
    },
    [setSheetListWidth],
  );
  return (
    <div hidden={!sheetListOpen && !darlingsOpen} className="h-full flex shrink-0">
      {darlingsOpen ? <DarlingsPane /> : <SheetListPane />}
      <ColumnResizeHandle
        testId="resize-sheetlist-handle"
        label="Resize Sheet List pane"
        currentWidth={sheetListWidth}
        minWidth={MIN_SHEET_LIST_WIDTH}
        maxWidth={MAX_SHEET_LIST_WIDTH}
        onResize={handleResize}
      />
    </div>
  );
});

const InspectorSlot = memo(function InspectorSlot() {
  const inspectorOpen = useAppStore((s) => s.layout.inspector_open);
  return (
    <div hidden={!inspectorOpen} className="h-full flex shrink-0">
      <InspectorDrawer />
    </div>
  );
});

export function AppShell() {
  const theme = useAppStore((s) => s.theme);
  const locale = useAppStore((s) => s.locale);
  void locale;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  useEffect(() => {
    const unbindKeys = bindGlobalShortcuts();
    const onContextMenu = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, [contenteditable="true"], .cm-content, .cm-editor')
      ) {
        return;
      }
      event.preventDefault();
    };
    document.addEventListener('contextmenu', onContextMenu, true);

    const onBlur = () => {
      void useEditorStore.getState().flushActiveSheet();
      void useGlueStore.getState().flushAllDirty();
      void useWorkbenchViewStore.getState().flushSecondarySheet();
    };
    window.addEventListener('blur', onBlur);

    let unlistenClose: (() => void) | null = null;
    void clioBridge
      .onCloseRequested(() => {
        if (useGlueStore.getState().hasDirtySheets()) {
          void useGlueStore.getState().flushAllDirty().then(() => {
            void useEditorStore.getState().requestWindowClose();
          });
          return;
        }
        void useEditorStore.getState().requestWindowClose();
      })
      .then((fn) => {
        unlistenClose = fn;
      });

    return () => {
      unbindKeys();
      document.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('blur', onBlur);
      unlistenClose?.();
    };
  }, []);

  return (
    <div
      data-testid="clio-appshell"
      style={{ minWidth: '1024px', minHeight: '640px' }}
      className="w-full h-screen flex flex-col overflow-hidden"
    >
      <TitleBar />
      <MenuBar />
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleWorkbenchDragEnd}
      >
        <div data-testid="workbench-columns" className="flex flex-1 min-h-0 overflow-hidden">
          <LibrarySlot />
          <SheetListSlot />
          <EditorStage />
          <InspectorSlot />
        </div>
      </DndContext>
      <CommandPalette />
      <BookshelfOverlay />
      <PreferencesModal />
      <QuickReferenceModal />
      <AboutClioModal />
      <QuickExportPopover />
      <UnsavedCloseDialog />
      <Toaster
        position="bottom-right"
        theme={theme === 'night' ? 'dark' : 'light'}
        toastOptions={{
          style: {
            borderRadius: '8px',
            fontSize: '12px',
          },
        }}
      />
    </div>
  );
}
