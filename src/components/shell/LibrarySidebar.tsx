import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Archive,
  BookOpen,
  ChevronRight,
  Clock,
  EyeOff,
  FileStack,
  Filter,
  Folder,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Heart,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import type {
  FolderNode,
  MountedWorkspaceSnapshot,
  SavedSmartFilter,
} from '../../bridge/clioBridge';
import { formatNumber, t } from '../../i18n';
import { DEFAULT_LIBRARY_WIDTH, useAppStore } from '../../store/appStore';
import { useInspectorStore } from '../../store/inspectorStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { SmartFilterModal } from './SmartFilterModal';

interface FolderRowProps {
  node: FolderNode;
  parentRelPath: string;
  depth: number;
  selectedFolderRelPath: string | null;
  activeFilterId: string | null;
  hideEmptyFolders: boolean;
  onSelect: (relPath: string) => void;
  onLoadFolder: (relPath: string) => void;
  onStartRename: (relPath: string, currentName: string) => void;
  onTrash: (relPath: string) => void;
}

function FolderTreeBranch({
  node,
  parentRelPath,
  depth,
  selectedFolderRelPath,
  activeFilterId,
  hideEmptyFolders,
  onSelect,
  onLoadFolder,
  onStartRename,
  onTrash,
}: FolderRowProps) {
  const [expanded, setExpanded] = useState(false);
  const isSelected = !activeFilterId && selectedFolderRelPath === node.rel_path;
  const visibleChildren = hideEmptyFolders
    ? node.children.filter((c) => c.total_sheet_count > 0)
    : node.children;
  const hasChildren = visibleChildren.length > 0;
  const showDualCount =
    node.children.length > 0 && node.total_sheet_count !== node.sheet_count;

  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } =
    useSortable({
      id: `folder:${node.rel_path}`,
      data: {
        kind: 'folder',
        relPath: node.rel_path,
        parentRelPath,
        name: node.name,
      },
    });

  const rowStyle: React.CSSProperties = {
    paddingLeft: `${8 + depth * 14}px`,
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <li>
      <div
        ref={setNodeRef}
        data-testid={`folder-node-${node.rel_path}`}
        style={rowStyle}
        className={`group flex items-center justify-between pr-2 py-1 rounded-[6px] transition-colors ${
          isOver
            ? 'ring-1 ring-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--ink-primary)]'
            : isSelected
              ? 'bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${node.name}`}
            onClick={(e) => e.stopPropagation()}
            className="p-0.5 text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--ink-primary)] cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="w-2.5 h-2.5 stroke-[1.75]" />
          </button>
          {hasChildren ? (
            <button
              type="button"
              data-testid={`folder-expand-${node.rel_path}`}
              aria-label={expanded ? t('Collapse folder') : t('Expand folder')}
              onClick={(e) => {
                e.stopPropagation();
                const nextExpanded = !expanded;
                setExpanded(nextExpanded);
                if (nextExpanded && node.loaded === false) {
                  onLoadFolder(node.rel_path);
                }
              }}
              className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
            >
              <ChevronRight
                className={`w-3 h-3 stroke-[1.75] transition-transform ${
                  expanded ? 'rotate-90' : ''
                }`}
              />
            </button>
          ) : (
            <span className="w-3 shrink-0" />
          )}
          <button
            type="button"
            onClick={() => onSelect(node.rel_path)}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
          >
            <Folder
              className={`w-3.5 h-3.5 stroke-[1.75] shrink-0 ${
                isSelected ? 'text-[var(--clio-accent)]' : ''
              }`}
            />
            <span className="truncate text-[13px]">{node.name}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {node.rel_path !== '' && (
            <div className="hidden group-hover:flex items-center gap-0.5">
              <button
                type="button"
                title={t('Rename')}
                aria-label={`${t('Rename')} ${node.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onStartRename(node.rel_path, node.name);
                }}
                className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <Pencil className="w-3 h-3 stroke-[1.75]" />
              </button>
              <button
                type="button"
                title={t('Move to Trash')}
                aria-label={`${t('Move to Trash')} ${node.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onTrash(node.rel_path);
                }}
                className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[#D9383A]"
              >
                <Trash2 className="w-3 h-3 stroke-[1.75]" />
              </button>
            </div>
          )}
          <span
            data-testid={`folder-counter-${node.rel_path}`}
            title={showDualCount ? t('Direct sheets / Total including subfolders') : undefined}
            className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]"
          >
            {showDualCount
              ? `${formatNumber(node.sheet_count)} / ${formatNumber(node.total_sheet_count)}`
              : formatNumber(node.total_sheet_count)}
          </span>
        </div>
      </div>

      {hasChildren && expanded && (
        <SortableContext
          items={visibleChildren.map((c) => `folder:${c.rel_path}`)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-0.5 mt-0.5">
            {visibleChildren.map((child) => (
              <FolderTreeBranch
                key={child.rel_path}
                node={child}
                parentRelPath={node.rel_path}
                depth={depth + 1}
                selectedFolderRelPath={selectedFolderRelPath}
                activeFilterId={activeFilterId}
                hideEmptyFolders={hideEmptyFolders}
                onSelect={onSelect}
                onLoadFolder={onLoadFolder}
                onStartRename={onStartRename}
                onTrash={onTrash}
              />
            ))}
          </ul>
        </SortableContext>
      )}
    </li>
  );
}

interface MountedRootSectionProps {
  root: MountedWorkspaceSnapshot;
  selectedFolderRelPath: string | null;
  activeFilterId: string | null;
  hideEmptyFolders: boolean;
  onSelect: (relPath: string) => void;
  onLoadFolder: (relPath: string) => void;
  onStartRename: (relPath: string, currentName: string) => void;
  onTrash: (relPath: string) => void;
  onRequestNewFolder: (parentRelPath: string) => void;
  onUnmount: (rootId: string) => void;
}

function MountedRootSection({
  root,
  selectedFolderRelPath,
  activeFilterId,
  hideEmptyFolders,
  onSelect,
  onLoadFolder,
  onStartRename,
  onTrash,
  onRequestNewFolder,
  onUnmount,
}: MountedRootSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const { setNodeRef, isOver } = useDroppable({
    id: `folder-root:${root.root_id}`,
    data: { kind: 'folder-root', relPath: root.tree.rel_path },
  });

  const isSelected = !activeFilterId && selectedFolderRelPath === root.tree.rel_path;
  const visibleChildren = hideEmptyFolders
    ? root.tree.children.filter((c) => c.total_sheet_count > 0)
    : root.tree.children;
  const showDualCount =
    root.tree.children.length > 0 && root.tree.total_sheet_count !== root.tree.sheet_count;

  return (
    <li data-testid={`root-section-${root.root_id}`} className="pt-1">
      <div
        ref={setNodeRef}
        className={`group flex items-center justify-between px-1.5 py-1 rounded-[6px] transition-colors ${
          isOver
            ? 'ring-1 ring-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--ink-primary)]'
            : isSelected
              ? 'bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium'
              : 'text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          {visibleChildren.length > 0 ? (
            <button
              type="button"
              aria-label={expanded ? t('Collapse folder') : t('Expand folder')}
              onClick={() => setExpanded((v) => !v)}
              className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
            >
              <ChevronRight
                className={`w-3 h-3 stroke-[1.75] transition-transform ${
                  expanded ? 'rotate-90' : ''
                }`}
              />
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <button
            type="button"
            data-testid={`root-select-btn-${root.root_id}`}
            onClick={() => onSelect(root.tree.rel_path)}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
          >
            <FolderOpen className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
            <span className="truncate text-[12px] font-semibold">{root.root_name}</span>
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title={t('New Folder')}
            aria-label={`${t('New Folder')} — ${root.root_name}`}
            onClick={(e) => {
              e.stopPropagation();
              onRequestNewFolder(root.tree.rel_path);
            }}
            className="hidden group-hover:inline-flex p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <FolderPlus className="w-3 h-3 stroke-[1.75]" />
          </button>
          <button
            type="button"
            data-testid={`unmount-root-btn-${root.root_id}`}
            title={t('Release from session')}
            aria-label={`${t('Release from session')}: ${root.root_name}`}
            onClick={(e) => {
              e.stopPropagation();
              onUnmount(root.root_id);
            }}
            className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[#D9383A] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <FolderMinus className="w-3 h-3 stroke-[1.75]" />
          </button>
          <span
            title={showDualCount ? t('Direct sheets / Total including subfolders') : undefined}
            className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)] pl-0.5"
          >
            {showDualCount
              ? `${formatNumber(root.tree.sheet_count)} / ${formatNumber(root.tree.total_sheet_count)}`
              : formatNumber(root.tree.total_sheet_count)}
          </span>
        </div>
      </div>

      {expanded && visibleChildren.length > 0 && (
        <SortableContext
          items={visibleChildren.map((c) => `folder:${c.rel_path}`)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-0.5 mt-0.5 pl-1">
            {visibleChildren.map((child) => (
              <FolderTreeBranch
                key={child.rel_path}
                node={child}
                parentRelPath={root.tree.rel_path}
                depth={0}
                selectedFolderRelPath={selectedFolderRelPath}
                activeFilterId={activeFilterId}
                hideEmptyFolders={hideEmptyFolders}
                onSelect={onSelect}
                onLoadFolder={onLoadFolder}
                onStartRename={onStartRename}
                onTrash={onTrash}
              />
            ))}
          </ul>
        </SortableContext>
      )}
    </li>
  );
}

export const LibrarySidebar = memo(function LibrarySidebar() {
  const locale = useAppStore((s) => s.locale);
  const libraryWidth = useAppStore((s) => s.layout.library_width ?? DEFAULT_LIBRARY_WIDTH);
  const hideEmptyFolders = useAppStore((s) => s.hideEmptyFolders);
  const toggleHideEmptyFolders = useAppStore((s) => s.toggleHideEmptyFolders);
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const savedFilters = useWorkspaceStore((s) => s.savedFilters);
  const activeFilterId = useWorkspaceStore((s) => s.activeFilterId);
  const pickAndMountFolder = useWorkspaceStore((s) => s.pickAndMountFolder);
  const unmountFolder = useWorkspaceStore((s) => s.unmountFolder);
  const selectFolder = useWorkspaceStore((s) => s.selectFolder);
  const loadFolder = useWorkspaceStore((s) => s.loadFolder);
  const selectSmartFilter = useWorkspaceStore((s) => s.selectSmartFilter);
  const upsertSmartFilter = useWorkspaceStore((s) => s.upsertSmartFilter);
  const deleteSmartFilter = useWorkspaceStore((s) => s.deleteSmartFilter);
  const createFolder = useWorkspaceStore((s) => s.createFolder);
  const renameItem = useWorkspaceStore((s) => s.renameItem);
  const trashItem = useWorkspaceStore((s) => s.trashItem);
  const darlings = useInspectorStore((s) => s.darlings);
  const darlingsOpen = useInspectorStore((s) => s.darlingsOpen);
  const setDarlingsOpen = useInspectorStore((s) => s.setDarlingsOpen);
  const loadDarlings = useInspectorStore((s) => s.loadDarlings);

  useEffect(() => {
    if (snapshot) {
      void loadDarlings();
    }
  }, [snapshot, loadDarlings]);

  const [creatingFolderParent, setCreatingFolderParent] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<SavedSmartFilter | null>(null);

  const { setNodeRef: setRootDropRef, isOver: isOverRoot } = useDroppable({
    id: 'folder-root',
    data: { kind: 'folder-root', relPath: mountedRoots[0]?.tree.rel_path ?? '' },
  });

  void locale;

  const totalSheets =
    mountedRoots.length > 0
      ? mountedRoots.reduce(
          (acc, r) =>
            acc +
            (r.tree.total_sheet_count > 0 || r.sheets.length === 0
              ? r.tree.total_sheet_count
              : r.sheets.length),
          0,
        )
      : snapshot
        ? snapshot.tree.total_sheet_count > 0 || snapshot.sheets.length === 0
          ? snapshot.tree.total_sheet_count
          : snapshot.sheets.length
        : 0;
  const visibleRootChildren = snapshot
    ? hideEmptyFolders
      ? snapshot.tree.children.filter((c) => c.total_sheet_count > 0)
      : snapshot.tree.children
    : [];

  const handleCreateFolderSubmit = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setCreatingFolderParent(null);
      return;
    }
    const parent = creatingFolderParent ?? selectedFolderRelPath ?? mountedRoots[0]?.tree.rel_path ?? '';
    const ok = await createFolder(parent, trimmed);
    if (ok) {
      setNewFolderName('');
      setCreatingFolderParent(null);
    }
  };

  const handleRenameSubmit = async () => {
    if (!renamingPath) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingPath(null);
      return;
    }
    const ok = await renameItem(renamingPath, trimmed);
    if (ok) {
      setRenamingPath(null);
      setRenameValue('');
    }
  };

  return (
    <aside
      data-testid="library-sidebar"
      aria-label={t('Library')}
      style={{
        width: `${libraryWidth}px`,
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-r flex flex-col justify-between shrink-0 select-none overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Quiet search field */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 stroke-[1.75] absolute left-2.5 top-2 text-[var(--ink-muted)] pointer-events-none" />
          <input
            type="text"
            readOnly
            placeholder={t('Search Library')}
            aria-label={t('Search Library')}
            onClick={() => useAppStore.getState().setCommandPaletteOpen(true)}
            style={{ backgroundColor: 'var(--bg-hover)' }}
            className="w-full rounded-[6px] py-1 pl-8 pr-2 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none cursor-pointer"
          />
        </div>

        {/* Workspace / Folders */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] truncate">
              {mountedRoots.length > 1 ? t('Session') : snapshot ? snapshot.root_name : t('Library')}
            </h2>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                data-testid="sidebar-bookshelf-btn"
                title={t('Bookshelf')}
                aria-label={t('Bookshelf')}
                onClick={() => useAppStore.getState().setBookshelfOpen(true)}
                className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
              {snapshot && (
                <button
                  type="button"
                  data-testid="toggle-hide-empty-folders-btn"
                  aria-pressed={hideEmptyFolders}
                  title={hideEmptyFolders ? t('Show empty folders') : t('Hide empty folders')}
                  aria-label={hideEmptyFolders ? t('Show empty folders') : t('Hide empty folders')}
                  onClick={() => void toggleHideEmptyFolders()}
                  className={`p-1 rounded-[6px] transition-colors ${
                    hideEmptyFolders
                      ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
              )}
              {snapshot && (
                <button
                  type="button"
                  data-testid="new-folder-btn"
                  title={t('New Folder')}
                  aria-label={t('New Folder')}
                  onClick={() =>
                    setCreatingFolderParent((cur) =>
                      cur !== null
                        ? null
                        : (selectedFolderRelPath ?? mountedRoots[0]?.tree.rel_path ?? ''),
                    )
                  }
                  className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
              )}
              <button
                type="button"
                data-testid="sidebar-mount-folder-btn"
                title={t('Add Folder to Session…')}
                aria-label={t('Add Folder to Session…')}
                onClick={() => void pickAndMountFolder()}
                className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            </div>
          </div>

          {creatingFolderParent !== null && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCreateFolderSubmit();
              }}
              className="px-2 mb-2"
            >
              <input
                type="text"
                autoFocus
                data-testid="new-folder-input"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onBlur={() => setCreatingFolderParent(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setCreatingFolderParent(null);
                }}
                placeholder={t('New Folder')}
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--clio-accent)',
                }}
                className="w-full rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
              />
            </form>
          )}

          {renamingPath && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRenameSubmit();
              }}
              className="px-2 mb-2"
            >
              <input
                type="text"
                autoFocus
                data-testid="rename-folder-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => setRenamingPath(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setRenamingPath(null);
                }}
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--clio-accent)',
                }}
                className="w-full rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
              />
            </form>
          )}

          <ul className="space-y-0.5">
            <li ref={setRootDropRef}>
              <button
                type="button"
                data-testid="all-sheets-filter-btn"
                onClick={() => selectFolder(null)}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] transition-colors ${
                  isOverRoot
                    ? 'ring-1 ring-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--ink-primary)]'
                    : !activeFilterId && selectedFolderRelPath === null
                      ? 'bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <FileStack className="w-3.5 h-3.5 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
                  <span className="truncate text-[13px]">{t('All Sheets')}</span>
                </span>
                <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-secondary)]">
                  {formatNumber(totalSheets)}
                </span>
              </button>
            </li>

            {mountedRoots.length > 0 ? (
              mountedRoots.map((root) => (
                <MountedRootSection
                  key={root.root_id}
                  root={root}
                  selectedFolderRelPath={selectedFolderRelPath}
                  activeFilterId={activeFilterId}
                  hideEmptyFolders={hideEmptyFolders}
                  onSelect={(rel) => selectFolder(rel)}
                  onLoadFolder={(rel) => void loadFolder(rel, false)}
                  onStartRename={(rel, name) => {
                    setRenamingPath(rel);
                    setRenameValue(name);
                  }}
                  onTrash={(rel) => void trashItem(rel)}
                  onRequestNewFolder={(parentRel) => setCreatingFolderParent(parentRel)}
                  onUnmount={(id) => void unmountFolder(id)}
                />
              ))
            ) : snapshot ? (
              <SortableContext
                items={visibleRootChildren.map((c) => `folder:${c.rel_path}`)}
                strategy={verticalListSortingStrategy}
              >
                {visibleRootChildren.map((child) => (
                  <FolderTreeBranch
                    key={child.rel_path}
                    node={child}
                    parentRelPath=""
                    depth={0}
                    selectedFolderRelPath={selectedFolderRelPath}
                    activeFilterId={activeFilterId}
                    hideEmptyFolders={hideEmptyFolders}
                    onSelect={(rel) => selectFolder(rel)}
                    onLoadFolder={(rel) => void loadFolder(rel, false)}
                    onStartRename={(rel, name) => {
                      setRenamingPath(rel);
                      setRenameValue(name);
                    }}
                    onTrash={(rel) => void trashItem(rel)}
                  />
                ))}
              </SortableContext>
            ) : (
              <li>
                <button
                  type="button"
                  onClick={() => void pickAndMountFolder()}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FolderOpen className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                    <span className="truncate text-[13px]">{t('Add Folder to Session…')}</span>
                  </span>
                </button>
              </li>
            )}
          </ul>
        </div>

        {/* Smart Filters */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t('Smart Filters')}
            </h2>
            {snapshot && (
              <button
                type="button"
                data-testid="new-smart-filter-btn"
                title={t('New Smart Filter')}
                aria-label={t('New Smart Filter')}
                onClick={() => {
                  setEditingFilter(null);
                  setFilterModalOpen(true);
                }}
                className="p-0.5 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            )}
          </div>

          <ul className="space-y-0.5">
            {savedFilters.map((filter) => {
              const isActive = activeFilterId === filter.id;
              return (
                <li key={filter.id}>
                  <div
                    data-testid={`smart-filter-item-${filter.id}`}
                    className={`group flex items-center justify-between px-2 py-1.5 rounded-[6px] transition-colors ${
                      isActive
                        ? 'bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void selectSmartFilter(filter.id)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <Filter
                        className={`w-3.5 h-3.5 stroke-[1.75] shrink-0 ${
                          isActive ? 'text-[var(--clio-accent)]' : ''
                        }`}
                      />
                      <span className="truncate text-[13px]">{filter.name}</span>
                    </button>
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`${t('Edit')} ${filter.name}`}
                        onClick={() => {
                          setEditingFilter(filter);
                          setFilterModalOpen(true);
                        }}
                        className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <Pencil className="w-3 h-3 stroke-[1.75]" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t('Delete')} ${filter.name}`}
                        onClick={() => void deleteSmartFilter(filter.id)}
                        className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[#D9383A]"
                      >
                        <Trash2 className="w-3 h-3 stroke-[1.75]" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}

            {savedFilters.length === 0 && (
              <li>
                <div className="flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-muted)]">
                  <span className="flex items-center gap-2 truncate">
                    <Clock className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                    <span className="truncate text-[12px]">{t('No saved filters yet')}</span>
                  </span>
                </div>
              </li>
            )}
          </ul>
        </div>

        {/* Darlings collection */}
        <div>
          <ul className="space-y-0.5">
            <li>
              <button
                type="button"
                data-testid="sidebar-darlings-btn"
                onClick={() => setDarlingsOpen(!darlingsOpen)}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] transition-colors ${
                  darlingsOpen
                    ? 'bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Heart
                    className={`w-3.5 h-3.5 stroke-[1.75] shrink-0 ${
                      darlingsOpen ? 'text-[var(--clio-accent)]' : ''
                    }`}
                  />
                  <span className="truncate text-[13px]">{t('Saved Clippings')}</span>
                </span>
                <span
                  data-testid="sidebar-darlings-count"
                  className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]"
                >
                  {formatNumber(darlings.length)}
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Trash & Archive status */}
      <div
        style={{ borderColor: 'var(--border-hairline)' }}
        className="border-t px-3 py-2 flex items-center justify-between text-[12px] text-[var(--ink-muted)]"
      >
        <span className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Trash')}</span>
        </span>
        <Archive className="w-3.5 h-3.5 stroke-[1.75]" />
      </div>

      <SmartFilterModal
        open={filterModalOpen}
        editingFilter={editingFilter}
        onOpenChange={setFilterModalOpen}
        onSave={upsertSmartFilter}
      />
    </aside>
  );
});
