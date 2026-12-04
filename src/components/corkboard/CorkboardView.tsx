import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  CheckSquare,
  CloudOff,
  Download,
  GripVertical,
  Layers,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { type KeyboardEvent, memo, type MouseEvent, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { FolderNode, SheetSummary, SortRuleKind } from '../../bridge/clioBridge';
import { formatNumber, t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useExportStore } from '../../store/exportStore';
import { useGlueStore } from '../../store/glueStore';
import { useInspectorStore } from '../../store/inspectorStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import {
  findFolderNode,
  getOrderedFilteredSheets,
  getOriginSubfolderLabel,
  parseScopedRelPath,
  useWorkspaceStore,
} from '../../store/workspaceStore';
import { CardContextMenu, type FolderOption, type SequenceDirection } from './CardContextMenu';

const STATUS_RIBBON_COLOR: Record<string, string> = {
  idea: '#8E8E93',
  draft: '#0A84FF',
  revision: '#FF9F0A',
  final: '#30D158',
};

function collectFoldersInRoot(
  node: FolderNode,
  rootName: string,
  targetRootId: string | null,
  out: FolderOption[],
): void {
  const parsed = parseScopedRelPath(node.rel_path);
  const matchesRoot = targetRootId === null || (parsed && parsed.rootId === targetRootId);
  if (matchesRoot) {
    const label = parsed
      ? parsed.innerRel
        ? `${rootName} / ${parsed.innerRel}`
        : rootName
      : node.rel_path || rootName;
    out.push({ relPath: node.rel_path, label });
  }
  for (const child of node.children) {
    collectFoldersInRoot(child, rootName, targetRootId, out);
  }
}

interface CorkboardCardProps {
  sheet: SheetSummary;
  dragEnabled: boolean;
  selected: boolean;
  renaming: boolean;
  siblingTitles: string[];
  originLabel: string | null;
  onCardClick: (relPath: string, event: MouseEvent<HTMLElement>) => void;
  onCardKeyDown: (relPath: string, event: KeyboardEvent<HTMLElement>) => void;
  onOpenContextMenu: (relPath: string, x: number, y: number) => void;
  onCommitRename: (relPath: string, nextTitle: string) => void;
  onCancelRename: () => void;
  onUpdateSynopsis: (relPath: string, synopsis: string) => void;
  onOpenSheet: (relPath: string) => void;
}

const CorkboardCard = memo(function CorkboardCard({
  sheet,
  dragEnabled,
  selected,
  renaming,
  siblingTitles,
  originLabel,
  onCardClick,
  onCardKeyDown,
  onOpenContextMenu,
  onCommitRename,
  onCancelRename,
  onUpdateSynopsis,
  onOpenSheet,
}: CorkboardCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sheet.rel_path,
    disabled: !dragEnabled,
  });

  const [renameDraft, setRenameDraft] = useState(sheet.title);

  const statusKey = (sheet.metadata.status ?? '').toLowerCase();
  const ribbonColor = STATUS_RIBBON_COLOR[statusKey] ?? 'var(--border-hairline)';
  const readOnly = sheet.frontmatter_malformed || sheet.is_cloud_placeholder;

    const submitRename = () => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      toast.error(t('Name cannot be empty'), { duration: 2500 });
      return;
    }
    if (
      trimmed.toLowerCase() !== sheet.title.toLowerCase() &&
      siblingTitles.some((s) => s.toLowerCase() === trimmed.toLowerCase())
    ) {
      toast.error(t('An item with that name already exists'), { duration: 2500 });
      return;
    }
    onCommitRename(sheet.rel_path, trimmed);
  };

  return (
    <article
      ref={setNodeRef}
      tabIndex={0}
      data-testid={`corkboard-card-${sheet.rel_path}`}
      aria-selected={selected}
      onClick={(e) => onCardClick(sheet.rel_path, e)}
      onDoubleClick={() => onOpenSheet(sheet.rel_path)}
      onKeyDown={(e) => onCardKeyDown(sheet.rel_path, e)}
      onContextMenu={(e) => {
        if ((e.target as Element)?.closest('textarea, input')) return;
        e.preventDefault();
        e.stopPropagation();
        onOpenContextMenu(sheet.rel_path, e.clientX, e.clientY);
      }}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: selected ? 'var(--clio-accent)' : 'var(--border-hairline)',
      }}
      className={`rounded-[8px] border shadow-sm flex flex-col overflow-hidden hover:border-[var(--clio-accent)] transition-colors outline-none focus:ring-1 focus:ring-[var(--clio-accent)] ${
        selected ? 'ring-2 ring-[var(--clio-accent)]' : ''
      }`}
    >
      {/* Status ribbon */}
      <div style={{ backgroundColor: ribbonColor }} className="h-1 w-full shrink-0" />

      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            {dragEnabled && (
              <button
                type="button"
                {...attributes}
                {...listeners}
                aria-label={`Drag ${sheet.title}`}
                className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-grab active:cursor-grabbing shrink-0"
              >
                <GripVertical className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            )}
            {renaming ? (
              <input
                type="text"
                autoFocus
                data-testid="corkboard-rename-input"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitRename();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    onCancelRename();
                  }
                }}
                onBlur={onCancelRename}
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--clio-accent)',
                }}
                className="w-full rounded border px-1.5 py-0.5 text-[13px] font-semibold text-[var(--ink-primary)] outline-none"
              />
            ) : (
              <h3 className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                {sheet.title}
              </h3>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
              {formatNumber(sheet.word_count)} {t('words')}
            </span>
            <button
              type="button"
              data-testid={`card-menu-trigger-${sheet.rel_path}`}
              aria-label={t('Card actions')}
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                onOpenContextMenu(sheet.rel_path, rect.left || 120, rect.bottom || 120);
              }}
              className="p-1 rounded-[5px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <MoreHorizontal className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          </div>
        </div>

        {readOnly ? (
          <div className="flex-1 flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] py-2">
            {sheet.is_cloud_placeholder ? (
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            )}
            <span>
              {sheet.is_cloud_placeholder
                ? t('This file is stored in the cloud and not yet downloaded locally')
                : t('Read-only until YAML is repaired')}
            </span>
          </div>
        ) : (
          <textarea
            rows={4}
            data-testid={`corkboard-synopsis-${sheet.rel_path}`}
            defaultValue={sheet.metadata.synopsis ?? ''}
            key={`cb-syn-${sheet.rel_path}-${sheet.metadata.synopsis ?? ''}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onBlur={(e) => {
              const nextVal = e.target.value.trim();
              if (nextVal !== (sheet.metadata.synopsis ?? '')) {
                onUpdateSynopsis(sheet.rel_path, nextVal);
              }
            }}
            placeholder={t('Write a synopsis for this card…')}
            style={{
              backgroundColor: 'var(--bg-stage)',
              borderColor: 'var(--border-subtle)',
            }}
            className="w-full flex-1 rounded-[5px] border px-2 py-1.5 text-[12px] text-[var(--ink-secondary)] outline-none focus:border-[var(--clio-accent)] resize-none leading-relaxed"
          />
        )}

        <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)] pt-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="uppercase tracking-wider shrink-0">
              {sheet.metadata.status || t('No status')}
            </span>
            {originLabel && (
              <span
                data-testid={`corkboard-origin-badge-${sheet.rel_path}`}
                style={{
                  backgroundColor: 'var(--bg-stage)',
                  borderColor: 'var(--border-hairline)',
                }}
                className="px-1.5 py-0.5 rounded border text-[10px] font-mono truncate"
              >
                {originLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSheet(sheet.rel_path);
            }}
            className="text-[var(--clio-accent)] hover:underline shrink-0"
          >
            {t('Open')}
          </button>
        </div>
      </div>
    </article>
  );
});

export const CorkboardView = memo(function CorkboardView() {
  const locale = useAppStore((s) => s.locale);
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const includeSubfolders = useWorkspaceStore((s) => s.includeSubfolders);
  const activeFilterId = useWorkspaceStore((s) => s.activeFilterId);
  const filterResultSheets = useWorkspaceStore((s) => s.filterResultSheets);
  const sortRulesByFolder = useWorkspaceStore((s) => s.sortRulesByFolder);
  const quickSearchQuery = useWorkspaceStore((s) => s.quickSearchQuery);
  const selectSheet = useWorkspaceStore((s) => s.selectSheet);
  const toggleIncludeSubfolders = useWorkspaceStore((s) => s.toggleIncludeSubfolders);
  const reorderFolderEntries = useWorkspaceStore((s) => s.reorderFolderEntries);
  const setFolderSortRule = useWorkspaceStore((s) => s.setFolderSortRule);
  const freezeSortAsManualOrder = useWorkspaceStore((s) => s.freezeSortAsManualOrder);
  const createSheet = useWorkspaceStore((s) => s.createSheet);
  const createSheetAfter = useWorkspaceStore((s) => s.createSheetAfter);
  const duplicateSheet = useWorkspaceStore((s) => s.duplicateSheet);
  const sequenceSheet = useWorkspaceStore((s) => s.sequenceSheet);
  const moveSheetToFolder = useWorkspaceStore((s) => s.moveSheetToFolder);
  const renameItem = useWorkspaceStore((s) => s.renameItem);
  const trashItem = useWorkspaceStore((s) => s.trashItem);
  const batchUpdateStatus = useWorkspaceStore((s) => s.batchUpdateStatus);
  const batchMoveSheets = useWorkspaceStore((s) => s.batchMoveSheets);
  const batchTrashSheets = useWorkspaceStore((s) => s.batchTrashSheets);

  const updateSheetMeta = useInspectorStore((s) => s.updateSheetMeta);
  const takeManualSnapshot = useInspectorStore((s) => s.takeManualSnapshot);
  const setCorkboardOpen = useWorkbenchViewStore((s) => s.setCorkboardOpen);
  const openSheetInSplitView = useWorkbenchViewStore((s) => s.openSheetInSplitView);

  void locale;

  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [lastClickedPath, setLastClickedPath] = useState<string | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    relPath: string;
    x: number;
    y: number;
  } | null>(null);
  const [pendingFreezeSeq, setPendingFreezeSeq] = useState<{
    relPath: string;
    direction: SequenceDirection;
  } | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const sheets = useMemo(
    () =>
      getOrderedFilteredSheets({
        snapshot,
        selectedFolderRelPath,
        includeSubfolders,
        activeFilterId,
        filterResultSheets,
        sortRulesByFolder,
        quickSearchQuery,
      }),
    [
      snapshot,
      selectedFolderRelPath,
      includeSubfolders,
      activeFilterId,
      filterResultSheets,
      sortRulesByFolder,
      quickSearchQuery,
    ],
  );

  const selectedFolderNode =
    snapshot && selectedFolderRelPath !== null
      ? findFolderNode(snapshot.tree, selectedFolderRelPath)
      : null;

  const hasSubfolderSheets = Boolean(
    snapshot &&
      !activeFilterId &&
      (selectedFolderRelPath !== null
        ? selectedFolderNode &&
          selectedFolderNode.children.length > 0 &&
          selectedFolderNode.total_sheet_count > selectedFolderNode.sheet_count
        : snapshot.tree.total_sheet_count > snapshot.sheets.length),
  );

  const folderKey = selectedFolderRelPath ?? '';
  const currentSort = sortRulesByFolder[folderKey] ?? 'manual';
  const isGlobalOrFilteredView =
    selectedFolderRelPath === null || Boolean(activeFilterId) || includeSubfolders;
  const canDragReorder = Boolean(snapshot) && !isGlobalOrFilteredView;
  const canSequence = Boolean(snapshot) && !isGlobalOrFilteredView;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || selectedFolderRelPath === null) return;
    if (currentSort !== 'manual') {
      toast.info(t('Switch to Manual order to drag-reorder cards'), { duration: 3000 });
      return;
    }
    const oldIdx = sheets.findIndex((s) => s.rel_path === active.id);
    const newIdx = sheets.findIndex((s) => s.rel_path === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const nextNames = arrayMove(sheets, oldIdx, newIdx).map((s) => s.file_name);
    void reorderFolderEntries(selectedFolderRelPath, nextNames);
  };

  const corkboardHeading = useMemo(() => {
    if (selectedFolderRelPath === null) {
      return mountedRoots.length > 1 ? t('All Sheets') : snapshot?.root_name || t('All Sheets');
    }
    const parsed = parseScopedRelPath(selectedFolderRelPath);
    if (parsed) {
      const rootName =
        mountedRoots.find((r) => r.root_id === parsed.rootId)?.root_name ?? parsed.rootId;
      return parsed.innerRel ? `${rootName} / ${parsed.innerRel}` : rootName;
    }
    return selectedFolderRelPath || snapshot?.root_name || t('All Sheets');
  }, [selectedFolderRelPath, mountedRoots, snapshot]);

  const getFoldersForSheet = (relPath: string): FolderOption[] => {
    if (!snapshot) return [];
    const parsed = parseScopedRelPath(relPath);
    const targetRootId = parsed ? parsed.rootId : null;
    const out: FolderOption[] = [];
    if (mountedRoots.length > 0 && targetRootId) {
      const root = mountedRoots.find((r) => r.root_id === targetRootId);
      if (root) {
        collectFoldersInRoot(root.tree, root.root_name, targetRootId, out);
        return out;
      }
    }
    collectFoldersInRoot(snapshot.tree, snapshot.root_name, null, out);
    return out;
  };

  const handleCardClick = (relPath: string, event: MouseEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey) {
      setSelectedPaths((prev) =>
        prev.includes(relPath) ? prev.filter((p) => p !== relPath) : [...prev, relPath],
      );
      setLastClickedPath(relPath);
      return;
    }
    if (event.shiftKey && lastClickedPath) {
      const start = sheets.findIndex((s) => s.rel_path === lastClickedPath);
      const end = sheets.findIndex((s) => s.rel_path === relPath);
      if (start >= 0 && end >= 0) {
        const [lo, hi] = start <= end ? [start, end] : [end, start];
        setSelectedPaths(sheets.slice(lo, hi + 1).map((s) => s.rel_path));
        return;
      }
    }
    setSelectedPaths([relPath]);
    setLastClickedPath(relPath);
  };

  const triggerSequence = (relPath: string, direction: SequenceDirection) => {
    if (!canSequence) return;
    if (currentSort !== 'manual') {
      setPendingFreezeSeq({ relPath, direction });
      return;
    }
    void sequenceSheet(relPath, direction, false);
  };

  const handleCardKeyDown = (relPath: string, event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as Element)?.closest('input, textarea')) return;

    if (event.key === 'F2') {
      event.preventDefault();
      setRenamingPath(relPath);
      return;
    }
    if (event.key === 'F10' && event.shiftKey) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      setContextMenu({ relPath, x: rect.left + 20, y: rect.top + 20 });
      return;
    }
    if (event.key === 'Escape') {
      setSelectedPaths([]);
      setContextMenu(null);
      return;
    }
    if (event.altKey) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        triggerSequence(relPath, 'prev');
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        triggerSequence(relPath, 'next');
      }
    }
  };

  const activeMenuSheet = contextMenu
    ? (sheets.find((s) => s.rel_path === contextMenu.relPath) ?? null)
    : null;
  const activeBatchTargets =
    activeMenuSheet && selectedPaths.length > 1 && selectedPaths.includes(activeMenuSheet.rel_path)
      ? selectedPaths
      : null;

  const targetCreateFolder =
    selectedFolderRelPath ??
    (mountedRoots[0]?.root_id ? `root::${mountedRoots[0].root_id}::` : '');

  const batchFolders =
    selectedPaths.length > 0 ? getFoldersForSheet(selectedPaths[0]) : [];

  return (
    <main
      data-testid="corkboard-view"
      style={{
        backgroundColor: 'var(--bg-stage)',
        fontFamily: 'var(--font-ui)',
      }}
      className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)]" />
          <h1 className="text-[14px] font-semibold text-[var(--ink-primary)]">
            {t('Card Board')} — {corkboardHeading}
          </h1>
          <span className="text-[12px] text-[var(--ink-muted)] tabular-nums">
            ({sheets.length})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="corkboard-new-card-btn"
            disabled={!snapshot}
            onClick={() => void createSheet(targetCreateFolder, t('Untitled Sheet'))}
            style={{ backgroundColor: 'var(--clio-accent)' }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium text-white hover:brightness-95 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2]" />
            <span>{t('New Card')}</span>
          </button>

          {selectedFolderRelPath !== null && !activeFilterId && (
            <select
              data-testid="corkboard-sort-select"
              aria-label={t('Sort order')}
              value={currentSort}
              onChange={(e) =>
                void setFolderSortRule(selectedFolderRelPath, e.target.value as SortRuleKind)
              }
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
              className="rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)]"
            >
              <option value="manual">{t('Manual order')}</option>
              <option value="alpha_asc">{t('Title A–Z')}</option>
              <option value="alpha_desc">{t('Title Z–A')}</option>
              <option value="modified_desc">{t('Recently modified')}</option>
              <option value="word_count_desc">{t('Word count')}</option>
            </select>
          )}

          {selectedFolderRelPath !== null && !activeFilterId && currentSort !== 'manual' && (
            <button
              type="button"
              data-testid="corkboard-freeze-order-btn"
              onClick={() =>
                void freezeSortAsManualOrder(
                  selectedFolderRelPath,
                  sheets.map((s) => s.file_name),
                )
              }
              style={{ borderColor: 'var(--border-hairline)' }}
              className="px-2.5 py-1 rounded-[6px] border text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              {t('Freeze as manual order')}
            </button>
          )}

          {(hasSubfolderSheets || includeSubfolders) && (
            <button
              type="button"
              data-testid="include-subfolders-toggle"
              aria-pressed={includeSubfolders}
              onClick={() => void toggleIncludeSubfolders()}
              className={`px-2.5 py-1 rounded-[6px] text-[12px] border transition-colors ${
                includeSubfolders
                  ? 'border-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--clio-accent)] font-medium'
                  : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {t('Include subfolders')}
            </button>
          )}
          <button
            type="button"
            data-testid="exit-corkboard-btn"
            onClick={() => setCorkboardOpen(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>{t('Back to Editor')}</span>
          </button>
        </div>
      </div>

      {isGlobalOrFilteredView && sheets.length > 0 && (
        <p
          data-testid="corkboard-global-reorder-note"
          className="text-[11px] text-[var(--ink-muted)]"
        >
          {t('Manual reordering is disabled in multi-folder or filtered views; status, move, rename, and export remain active.')}
        </p>
      )}

      {pendingFreezeSeq && (
        <div
          data-testid="corkboard-freeze-prompt"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--clio-accent)',
          }}
          className="flex items-center justify-between gap-3 rounded-[8px] border px-3 py-2 text-[12px]"
        >
          <span className="text-[var(--ink-primary)]">
            {t('This folder uses automatic sorting. Freeze current order as manual and apply move?')}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="corkboard-freeze-and-apply-btn"
              onClick={() => {
                const { relPath, direction } = pendingFreezeSeq;
                setPendingFreezeSeq(null);
                void sequenceSheet(relPath, direction, true);
              }}
              style={{ backgroundColor: 'var(--clio-accent)' }}
              className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium text-white hover:brightness-95"
            >
              {t('Freeze current order as manual and apply')}
            </button>
            <button
              type="button"
              onClick={() => setPendingFreezeSeq(null)}
              className="px-2 py-1 rounded-[6px] text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}

      {selectedPaths.length > 1 && (
        <div
          data-testid="corkboard-batch-bar"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-[12px]"
        >
          <span className="flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
            <CheckSquare className="w-3.5 h-3.5 text-[var(--clio-accent)]" />
            <span>
              {selectedPaths.length} {t('selected')}
            </span>
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <select
              data-testid="corkboard-batch-status-select"
              defaultValue=""
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                void batchUpdateStatus(selectedPaths, val === '__clear__' ? null : val);
                e.target.value = '';
              }}
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
              className="rounded-[6px] border px-2 py-1 text-[11px] text-[var(--ink-primary)]"
            >
              <option value="" disabled>
                {t('Status')}…
              </option>
              <option value="idea">{t('Idea')}</option>
              <option value="draft">{t('Draft')}</option>
              <option value="revision">{t('Revision')}</option>
              <option value="final">{t('Final')}</option>
              <option value="__clear__">{t('No status')}</option>
            </select>

            {batchFolders.length > 0 && (
              <select
                data-testid="corkboard-batch-move-select"
                defaultValue=""
                onChange={(e) => {
                  const dest = e.target.value;
                  if (dest === '') return;
                  void batchMoveSheets(selectedPaths, dest);
                  e.target.value = '';
                }}
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
                className="rounded-[6px] border px-2 py-1 text-[11px] text-[var(--ink-primary)] max-w-[180px]"
              >
                <option value="" disabled>
                  {t('Move to Folder')}…
                </option>
                {batchFolders.map((f) => (
                  <option key={f.relPath} value={f.relPath}>
                    {f.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              data-testid="corkboard-batch-glue-btn"
              onClick={() =>
                void useGlueStore.getState().openGlue(selectedPaths, corkboardHeading)
              }
              style={{ borderColor: 'var(--border-hairline)' }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border text-[11px] hover:bg-[var(--bg-hover)]"
            >
              <Layers className="w-3 h-3" />
              <span>{t('Continuous View')}</span>
            </button>

            <button
              type="button"
              data-testid="corkboard-batch-export-btn"
              onClick={() => void useExportStore.getState().openExportForSheets(selectedPaths)}
              style={{ borderColor: 'var(--border-hairline)' }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border text-[11px] hover:bg-[var(--bg-hover)]"
            >
              <Download className="w-3 h-3" />
              <span>{t('Export Selection')}</span>
            </button>

            <button
              type="button"
              data-testid="corkboard-batch-trash-btn"
              onClick={() => {
                void batchTrashSheets(selectedPaths);
                setSelectedPaths([]);
              }}
              style={{ borderColor: 'var(--border-hairline)' }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border text-[11px] text-red-600 dark:text-red-400 hover:bg-[var(--bg-hover)]"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t('Move to Trash')}</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPaths([])}
              className="px-2 py-1 rounded-[6px] text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
            >
              {t('Clear selection')}
            </button>
          </div>
        </div>
      )}

      {sheets.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[13px] text-[var(--ink-muted)]">
          {t('No sheets in this folder')}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={sheets.map((s) => s.rel_path)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-10">
              {sheets.map((sheet) => (
                <CorkboardCard
                  key={sheet.rel_path}
                  sheet={sheet}
                  dragEnabled={canDragReorder}
                  selected={selectedPaths.includes(sheet.rel_path)}
                  renaming={renamingPath === sheet.rel_path}
                  siblingTitles={sheets
                    .filter((s) => s.folder_rel_path === sheet.folder_rel_path)
                    .map((s) => s.title)}
                  originLabel={
                    includeSubfolders || selectedFolderRelPath === null
                      ? getOriginSubfolderLabel(
                          sheet.folder_rel_path,
                          selectedFolderRelPath,
                          mountedRoots,
                        )
                      : null
                  }
                  onCardClick={handleCardClick}
                  onCardKeyDown={handleCardKeyDown}
                  onOpenContextMenu={(relPath, x, y) => {
                    if (!selectedPaths.includes(relPath)) {
                      setSelectedPaths([relPath]);
                      setLastClickedPath(relPath);
                    }
                    setContextMenu({ relPath, x, y });
                  }}
                  onCommitRename={(relPath, nextTitle) => {
                    setRenamingPath(null);
                    void renameItem(relPath, nextTitle);
                  }}
                  onCancelRename={() => setRenamingPath(null)}
                  onUpdateSynopsis={(rel, syn) =>
                    void updateSheetMeta(rel, {
                      synopsis: syn || null,
                      clear_synopsis: syn === '',
                    })
                  }
                  onOpenSheet={(rel) => {
                    setCorkboardOpen(false);
                    void selectSheet(rel);
                  }}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {activeMenuSheet && contextMenu && (
        <CardContextMenu
          sheet={activeMenuSheet}
          x={contextMenu.x}
          y={contextMenu.y}
          canSequence={canSequence}
          folders={getFoldersForSheet(activeMenuSheet.rel_path)}
          selectedCount={activeBatchTargets ? activeBatchTargets.length : 1}
          onClose={() => setContextMenu(null)}
          onOpenInEditor={(rel) => {
            setCorkboardOpen(false);
            void selectSheet(rel);
          }}
          onOpenInSplitView={(rel) => void openSheetInSplitView(rel)}
          onNewCardAfter={(rel) => void createSheetAfter(rel)}
          onDuplicate={(rel) => void duplicateSheet(rel)}
          onSequence={(rel, dir) => triggerSequence(rel, dir)}
          onMoveToFolder={(rel, dest) => {
            if (activeBatchTargets) {
              void batchMoveSheets(activeBatchTargets, dest);
            } else {
              void moveSheetToFolder(rel, dest);
            }
          }}
          onChangeStatus={(rel, status) => {
            if (activeBatchTargets) {
              void batchUpdateStatus(activeBatchTargets, status);
            } else {
              void updateSheetMeta(rel, {
                status,
                clear_status: status === null,
              });
            }
          }}
          onStartRename={(rel) => setRenamingPath(rel)}
          onSaveVersion={(rel) => void takeManualSnapshot(rel)}
          onExportSheet={(rel) => {
            if (activeBatchTargets) {
              void useExportStore.getState().openExportForSheets(activeBatchTargets);
            } else {
              void useExportStore.getState().openExportForSheets([rel]);
            }
          }}
          onTrash={(rel) => {
            if (activeBatchTargets) {
              void batchTrashSheets(activeBatchTargets);
              setSelectedPaths([]);
            } else {
              void trashItem(rel);
            }
          }}
        />
      )}
    </main>
  );
});
