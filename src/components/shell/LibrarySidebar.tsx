import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Archive,
  ChevronRight,
  Clock,
  FileStack,
  Filter,
  Folder,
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
import type { FolderNode, SavedSmartFilter } from '../../bridge/clioBridge';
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
  onSelect: (relPath: string) => void;
  onStartRename: (relPath: string, currentName: string) => void;
  onTrash: (relPath: string) => void;
}

function FolderTreeBranch({
  node,
  parentRelPath,
  depth,
  selectedFolderRelPath,
  activeFilterId,
  onSelect,
  onStartRename,
  onTrash,
}: FolderRowProps) {
  const [expanded, setExpanded] = useState(true);
  const isSelected = !activeFilterId && selectedFolderRelPath === node.rel_path;
  const hasChildren = node.children.length > 0;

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
          <button
            type="button"
            onClick={() => onSelect(node.rel_path)}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
          >
            {hasChildren ? (
              <span
                role="presentation"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((v) => !v);
                }}
                className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <ChevronRight
                  className={`w-3 h-3 stroke-[1.75] transition-transform ${
                    expanded ? 'rotate-90' : ''
                  }`}
                />
              </span>
            ) : (
              <span className="w-3 shrink-0" />
            )}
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
          <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
            {formatNumber(node.total_sheet_count)}
          </span>
        </div>
      </div>

      {hasChildren && expanded && (
        <SortableContext
          items={node.children.map((c) => `folder:${c.rel_path}`)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-0.5 mt-0.5">
            {node.children.map((child) => (
              <FolderTreeBranch
                key={child.rel_path}
                node={child}
                parentRelPath={node.rel_path}
                depth={depth + 1}
                selectedFolderRelPath={selectedFolderRelPath}
                activeFilterId={activeFilterId}
                onSelect={onSelect}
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
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const savedFilters = useWorkspaceStore((s) => s.savedFilters);
  const activeFilterId = useWorkspaceStore((s) => s.activeFilterId);
  const pickAndOpenWorkspace = useWorkspaceStore((s) => s.pickAndOpenWorkspace);
  const selectFolder = useWorkspaceStore((s) => s.selectFolder);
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

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<SavedSmartFilter | null>(null);

  const { setNodeRef: setRootDropRef, isOver: isOverRoot } = useDroppable({
    id: 'folder-root',
    data: { kind: 'folder-root', relPath: '' },
  });

  void locale;

  const totalSheets = snapshot ? snapshot.sheets.length : 0;

  const handleCreateFolderSubmit = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setCreatingFolder(false);
      return;
    }
    const parent = selectedFolderRelPath ?? '';
    const ok = await createFolder(parent, trimmed);
    if (ok) {
      setNewFolderName('');
      setCreatingFolder(false);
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
              {snapshot ? snapshot.root_name : t('Library')}
            </h2>
            <div className="flex items-center gap-0.5">
              {snapshot && (
                <button
                  type="button"
                  data-testid="new-folder-btn"
                  title={t('New Folder')}
                  aria-label={t('New Folder')}
                  onClick={() => setCreatingFolder((v) => !v)}
                  className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
              )}
              <button
                type="button"
                data-testid="sidebar-open-folder-btn"
                title={t('Open Folder…')}
                aria-label={t('Open Folder…')}
                onClick={() => void pickAndOpenWorkspace()}
                className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            </div>
          </div>

          {creatingFolder && (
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
                onBlur={() => setCreatingFolder(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setCreatingFolder(false);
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

            {snapshot ? (
              <SortableContext
                items={snapshot.tree.children.map((c) => `folder:${c.rel_path}`)}
                strategy={verticalListSortingStrategy}
              >
                {snapshot.tree.children.map((child) => (
                  <FolderTreeBranch
                    key={child.rel_path}
                    node={child}
                    parentRelPath=""
                    depth={0}
                    selectedFolderRelPath={selectedFolderRelPath}
                    activeFilterId={activeFilterId}
                    onSelect={(rel) => selectFolder(rel)}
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
                  onClick={() => void pickAndOpenWorkspace()}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FolderOpen className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
                    <span className="truncate text-[13px]">{t('Open Folder…')}</span>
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
                  <span className="truncate text-[13px]">{t('Darlings')}</span>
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
