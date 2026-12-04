import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CloudOff,
  Columns2,
  FileText,
  GripVertical,
  Layers,
  LayoutGrid,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { SheetSummary, SortRuleKind } from '../../bridge/clioBridge';
import { formatNumber, t } from '../../i18n';
import { DEFAULT_SHEET_LIST_WIDTH, useAppStore } from '../../store/appStore';
import { useGlueStore } from '../../store/glueStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import {
  findFolderNode,
  getOrderedFilteredSheets,
  getOriginSubfolderLabel,
  parseScopedRelPath,
  useWorkspaceStore,
} from '../../store/workspaceStore';

interface SortableSheetCardProps {
  sheet: SheetSummary;
  index: number;
  total: number;
  isSelected: boolean;
  isMultiSelected: boolean;
  dragEnabled: boolean;
  canReorderManual: boolean;
  originLabel: string | null;
  onCardClick: (e: React.MouseEvent, sheet: SheetSummary, index: number) => void;
  onStartRename: (sheet: SheetSummary) => void;
  onTrash: (relPath: string) => void;
  onMoveStep: (index: number, delta: -1 | 1) => void;
}

const SortableSheetCard = memo(function SortableSheetCard({
  sheet,
  index,
  total,
  isSelected,
  isMultiSelected,
  dragEnabled,
  canReorderManual,
  originLabel,
  onCardClick,
  onStartRename,
  onTrash,
  onMoveStep,
}: SortableSheetCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `sheet:${sheet.rel_path}`,
    disabled: !dragEnabled,
    data: {
      kind: 'sheet',
      relPath: sheet.rel_path,
      folderRelPath: sheet.folder_rel_path,
      fileName: sheet.file_name,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    backgroundColor: isSelected || isMultiSelected ? 'var(--bg-active)' : 'transparent',
    borderColor: isSelected || isMultiSelected ? 'var(--border-subtle)' : 'transparent',
  };

  return (
    <article
      ref={setNodeRef}
      data-testid={`sheet-card-${sheet.rel_path}`}
      data-multi-selected={isMultiSelected ? 'true' : 'false'}
      onClick={(e) => onCardClick(e, sheet, index)}
      style={style}
      className="group rounded-[6px] p-2.5 border hover:bg-[var(--bg-hover)] cursor-pointer transition-colors space-y-1"
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--ink-primary)] truncate">
          {dragEnabled && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag ${sheet.title}`}
              onClick={(e) => e.stopPropagation()}
              className="p-0.5 -ml-1 text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--ink-primary)] cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3 h-3 stroke-[1.75]" />
            </button>
          )}
          {sheet.is_cloud_placeholder ? (
            <CloudOff className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)] shrink-0" />
          ) : (
            <FileText
              className={`w-3.5 h-3.5 stroke-[1.75] shrink-0 ${
                isSelected ? 'text-[var(--clio-accent)]' : 'text-[var(--ink-muted)]'
              }`}
            />
          )}
          <span className="truncate">{sheet.title}</span>
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {sheet.frontmatter_malformed && (
            <span title={t('YAML metadata header is malformed — file preserved intact')}>
              <AlertTriangle className="w-3 h-3 stroke-[1.75] text-amber-500" />
            </span>
          )}
          <div className="hidden group-hover:flex items-center gap-0.5">
            {canReorderManual && index > 0 && (
              <button
                type="button"
                title={t('Move Up')}
                aria-label={`${t('Move Up')} ${sheet.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveStep(index, -1);
                }}
                className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <ArrowUp className="w-3 h-3 stroke-[1.75]" />
              </button>
            )}
            {canReorderManual && index < total - 1 && (
              <button
                type="button"
                title={t('Move Down')}
                aria-label={`${t('Move Down')} ${sheet.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveStep(index, 1);
                }}
                className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <ArrowDown className="w-3 h-3 stroke-[1.75]" />
              </button>
            )}
            <button
              type="button"
              title={t('Rename')}
              aria-label={`${t('Rename')} ${sheet.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onStartRename(sheet);
              }}
              className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <Pencil className="w-3 h-3 stroke-[1.75]" />
            </button>
            <button
              type="button"
              title={t('Move to Trash')}
              aria-label={`${t('Move to Trash')} ${sheet.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onTrash(sheet.rel_path);
              }}
              className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[#D9383A]"
            >
              <Trash2 className="w-3 h-3 stroke-[1.75]" />
            </button>
          </div>
          <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-secondary)]">
            {formatNumber(sheet.word_count)}
          </span>
        </div>
      </div>

      {sheet.excerpt && (
        <p className="text-[12px] text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
          {sheet.excerpt}
        </p>
      )}

      {(originLabel || (sheet.metadata.keywords && sheet.metadata.keywords.length > 0)) && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {originLabel && (
            <span
              data-testid={`sheet-origin-badge-${sheet.rel_path}`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-muted)',
              }}
              className="px-1.5 py-0.5 rounded border text-[10px] font-mono truncate max-w-[180px]"
            >
              {originLabel}
            </span>
          )}
          {(sheet.metadata.keywords ?? []).slice(0, 3).map((kw) => (
            <span
              key={kw}
              style={{
                backgroundColor: 'var(--bg-hover)',
                color: 'var(--ink-secondary)',
              }}
              className="px-1.5 py-0.5 rounded text-[10px] font-medium"
            >
              {kw}
            </span>
          ))}
        </div>
      )}
    </article>
  );
});

export const SheetListPane = memo(function SheetListPane() {
  const locale = useAppStore((s) => s.locale);
  const sheetListWidth = useAppStore((s) => s.layout.sheet_list_width ?? DEFAULT_SHEET_LIST_WIDTH);
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const includeSubfolders = useWorkspaceStore((s) => s.includeSubfolders);
  const selectedSheetRelPath = useWorkspaceStore((s) => s.selectedSheetRelPath);
  const selectedSheetPaths = useWorkspaceStore((s) => s.selectedSheetPaths);
  const sortRulesByFolder = useWorkspaceStore((s) => s.sortRulesByFolder);
  const savedFilters = useWorkspaceStore((s) => s.savedFilters);
  const activeFilterId = useWorkspaceStore((s) => s.activeFilterId);
  const filterResultSheets = useWorkspaceStore((s) => s.filterResultSheets);
  const quickSearchQuery = useWorkspaceStore((s) => s.quickSearchQuery);

  const selectSheet = useWorkspaceStore((s) => s.selectSheet);
  const toggleIncludeSubfolders = useWorkspaceStore((s) => s.toggleIncludeSubfolders);
  const setSelectedSheetPaths = useWorkspaceStore((s) => s.setSelectedSheetPaths);
  const setQuickSearchQuery = useWorkspaceStore((s) => s.setQuickSearchQuery);
  const setFolderSortRule = useWorkspaceStore((s) => s.setFolderSortRule);
  const freezeSortAsManualOrder = useWorkspaceStore((s) => s.freezeSortAsManualOrder);
  const reorderFolderEntries = useWorkspaceStore((s) => s.reorderFolderEntries);
  const createSheet = useWorkspaceStore((s) => s.createSheet);
  const renameItem = useWorkspaceStore((s) => s.renameItem);
  const trashItem = useWorkspaceStore((s) => s.trashItem);
  const openGlue = useGlueStore((s) => s.openGlue);
  const exitGlue = useGlueStore((s) => s.exitGlue);
  const glueActive = useGlueStore((s) => s.active);
  const corkboardOpen = useWorkbenchViewStore((s) => s.corkboardOpen);
  const toggleCorkboard = useWorkbenchViewStore((s) => s.toggleCorkboard);
  const splitViewOpen = useWorkbenchViewStore((s) => s.splitViewOpen);
  const toggleSplitView = useWorkbenchViewStore((s) => s.toggleSplitView);

  const [creatingSheet, setCreatingSheet] = useState(false);
  const [newSheetName, setNewSheetName] = useState('');
  const [renamingSheetPath, setRenamingSheetPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  void locale;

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

  const activeFilter = activeFilterId
    ? savedFilters.find((f) => f.id === activeFilterId) ?? null
    : null;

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

  const sortFolderKey = activeFilterId ? '__filter__' : (selectedFolderRelPath ?? '');
  const currentSortRule: SortRuleKind = sortRulesByFolder[sortFolderKey] ?? 'manual';
  const canReorderManual =
    Boolean(snapshot) &&
    !activeFilterId &&
    !includeSubfolders &&
    selectedFolderRelPath !== null &&
    currentSortRule === 'manual' &&
    quickSearchQuery.trim() === '';

  const headerTitle = useMemo(() => {
    if (activeFilter) return activeFilter.name;
    if (selectedFolderRelPath === null) {
      return mountedRoots.length > 1 ? t('All Sheets') : t('Sheets');
    }
    const parsed = parseScopedRelPath(selectedFolderRelPath);
    if (parsed) {
      if (!parsed.innerRel) {
        return mountedRoots.find((r) => r.root_id === parsed.rootId)?.root_name ?? t('Sheets');
      }
      return parsed.innerRel.split('/').pop() ?? t('Sheets');
    }
    return selectedFolderRelPath.split('/').pop() || snapshot?.root_name || t('Sheets');
  }, [activeFilter, selectedFolderRelPath, mountedRoots, snapshot]);

  const virtualizer = useVirtualizer({
    count: sheets.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 86,
    overscan: 6,
    initialRect: { width: sheetListWidth, height: 600 },
    measureElement: (el) => {
      const h = el.getBoundingClientRect().height;
      return h > 0 ? h : 86;
    },
    observeElementRect: (instance, cb) => {
      const el = instance.scrollElement;
      if (!el) return;
      const emit = () => {
        const rect = el.getBoundingClientRect();
        cb({
          width: rect.width > 0 ? rect.width : sheetListWidth,
          height: rect.height > 0 ? rect.height : 600,
        });
      };
      emit();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(emit);
      observer.observe(el);
      return () => observer.disconnect();
    },
  });

  const handleCreateSheetSubmit = async () => {
    const trimmed = newSheetName.trim();
    if (!trimmed) {
      setCreatingSheet(false);
      return;
    }
    const parent = selectedFolderRelPath ?? mountedRoots[0]?.tree.rel_path ?? '';
    const ok = await createSheet(parent, trimmed);
    if (ok) {
      setNewSheetName('');
      setCreatingSheet(false);
    }
  };

  const handleRenameSubmit = async () => {
    if (!renamingSheetPath) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingSheetPath(null);
      return;
    }
    const ok = await renameItem(renamingSheetPath, trimmed);
    if (ok) {
      setRenamingSheetPath(null);
      setRenameValue('');
    }
  };

  const handleCardClick = (e: React.MouseEvent, sheet: SheetSummary, index: number) => {
    if (e.shiftKey && selectedSheetRelPath) {
      const anchorIdx = sheets.findIndex((s) => s.rel_path === selectedSheetRelPath);
      if (anchorIdx >= 0) {
        const start = Math.min(anchorIdx, index);
        const end = Math.max(anchorIdx, index);
        const range = sheets.slice(start, end + 1).map((s) => s.rel_path);
        setSelectedSheetPaths(range);
        if (range.length >= 2) {
          void openGlue(range, `${headerTitle} (${range.length})`);
        }
        return;
      }
    }

    if (e.ctrlKey || e.metaKey) {
      const exists = selectedSheetPaths.includes(sheet.rel_path);
      const next = exists
        ? selectedSheetPaths.filter((p) => p !== sheet.rel_path)
        : [...selectedSheetPaths, sheet.rel_path];
      setSelectedSheetPaths(next);
      if (next.length >= 2) {
        const orderedSelection = sheets
          .filter((s) => next.includes(s.rel_path))
          .map((s) => s.rel_path);
        void openGlue(orderedSelection, `${headerTitle} (${orderedSelection.length})`);
      } else if (next.length === 1) {
        if (glueActive) void exitGlue();
        void selectSheet(next[0]);
      }
      return;
    }

    if (glueActive) {
      void exitGlue();
    }
    void selectSheet(sheet.rel_path);
  };

  const handleMoveStep = (index: number, delta: -1 | 1) => {
    if (!canReorderManual || selectedFolderRelPath === null) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= sheets.length) return;
    const nextNames = sheets.map((s) => s.file_name);
    const [moved] = nextNames.splice(index, 1);
    nextNames.splice(nextIdx, 0, moved);
    void reorderFolderEntries(selectedFolderRelPath, nextNames);
  };

  const handleEditGroupInGlue = () => {
    if (sheets.length === 0) return;
    const targetPaths =
      selectedSheetPaths.length >= 2
        ? sheets.filter((s) => selectedSheetPaths.includes(s.rel_path)).map((s) => s.rel_path)
        : sheets.map((s) => s.rel_path);
    void openGlue(targetPaths, headerTitle);
  };

  const handleFreezeSort = async () => {
    if (selectedFolderRelPath === null || activeFilterId) return;
    const orderedNames = sheets.map((s) => s.file_name);
    const ok = await freezeSortAsManualOrder(selectedFolderRelPath, orderedNames);
    if (ok) {
      toast.success(t('Current sort order saved as manual order'), { duration: 3000 });
    }
  };

  const sortableIds = useMemo(() => sheets.map((s) => `sheet:${s.rel_path}`), [sheets]);

  return (
    <section
      data-testid="sheetlist-pane"
      aria-label={t('Sheets')}
      style={{
        width: `${sheetListWidth}px`,
        backgroundColor: 'var(--bg-sheetlist)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-r flex flex-col shrink-0 select-none overflow-hidden"
    >
      <div
        style={{ borderColor: 'var(--border-subtle)' }}
        className="h-9 border-b px-3 flex items-center justify-between gap-1 shrink-0"
      >
        <span className="text-[12px] font-semibold text-[var(--ink-primary)] truncate">
          {headerTitle}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          {snapshot && (
            <>
              <button
                type="button"
                data-testid="toggle-corkboard-btn"
                title={t('Card Board')}
                aria-label={t('Card Board')}
                onClick={toggleCorkboard}
                className={`p-1 rounded-[6px] transition-colors ${
                  corkboardOpen
                    ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
              <button
                type="button"
                data-testid="toggle-split-view-btn"
                title={t('Split View')}
                aria-label={t('Split View')}
                onClick={() => void toggleSplitView()}
                className={`p-1 rounded-[6px] transition-colors ${
                  splitViewOpen
                    ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            </>
          )}
          {snapshot && sheets.length > 0 && (
            <button
              type="button"
              data-testid="edit-group-glue-btn"
              title={t('Edit group in Continuous View')}
              aria-label={t('Edit group in Continuous View')}
              onClick={handleEditGroupInGlue}
              className={`p-1 rounded-[6px] transition-colors ${
                glueActive
                  ? 'text-[var(--clio-accent)] bg-[var(--bg-active)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          )}
          <button
            type="button"
            data-testid="new-sheet-btn"
            disabled={!snapshot}
            aria-label={t('New Sheet')}
            title={t('New Sheet')}
            onClick={() => setCreatingSheet((v) => !v)}
            className={`p-1 rounded-[6px] transition-colors ${
              snapshot
                ? 'text-[var(--ink-secondary)] hover:text-[var(--clio-accent)] hover:bg-[var(--bg-hover)]'
                : 'text-[var(--ink-muted)] opacity-50 cursor-default'
            }`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
        </div>
      </div>

      {/* Quick search + Sort rule bar */}
      {snapshot && (
        <div
          style={{ borderColor: 'var(--border-subtle)' }}
          className="px-2 py-1.5 border-b space-y-1.5 shrink-0"
        >
          <div className="relative flex items-center">
            <Search className="w-3 h-3 stroke-[1.75] absolute left-2 text-[var(--ink-muted)] pointer-events-none" />
            <input
              type="text"
              data-testid="sheetlist-quick-search"
              value={quickSearchQuery}
              onChange={(e) => setQuickSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setQuickSearchQuery('');
                }
              }}
              placeholder={t('Filter sheets…')}
              aria-label={t('Filter sheets…')}
              style={{ backgroundColor: 'var(--bg-hover)' }}
              className="w-full rounded-[5px] py-1 pl-7 pr-6 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
            />
            {quickSearchQuery && (
              <button
                type="button"
                aria-label={t('Clear filter')}
                onClick={() => setQuickSearchQuery('')}
                className="absolute right-1.5 p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="w-3 h-3 stroke-[1.75]" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <select
              data-testid="sheetlist-sort-select"
              aria-label={t('Sort order')}
              value={currentSortRule}
              onChange={(e) =>
                void setFolderSortRule(sortFolderKey, e.target.value as SortRuleKind)
              }
              style={{
                backgroundColor: 'var(--bg-hover)',
                color: 'var(--ink-secondary)',
              }}
              className="flex-1 min-w-0 rounded-[5px] px-1.5 py-0.5 text-[11px] outline-none cursor-pointer"
            >
              <option value="manual">{t('Manual order')}</option>
              <option value="alpha_asc">{t('Title A–Z')}</option>
              <option value="alpha_desc">{t('Title Z–A')}</option>
              <option value="modified_desc">{t('Recently modified')}</option>
              <option value="word_count_desc">{t('Word count')}</option>
            </select>

            {currentSortRule !== 'manual' &&
              !activeFilterId &&
              !includeSubfolders &&
              selectedFolderRelPath !== null && (
                <button
                  type="button"
                  data-testid="freeze-manual-order-btn"
                  title={t('Freeze as manual order')}
                  onClick={() => void handleFreezeSort()}
                  style={{
                    backgroundColor: 'var(--bg-hover)',
                    color: 'var(--clio-accent)',
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-medium hover:brightness-95 shrink-0"
                >
                  <Lock className="w-2.5 h-2.5 stroke-[2]" />
                  <span>{t('Freeze')}</span>
                </button>
              )}
          </div>

          {(hasSubfolderSheets || includeSubfolders) && (
            <button
              type="button"
              data-testid="include-subfolders-toggle"
              aria-pressed={includeSubfolders}
              onClick={() => void toggleIncludeSubfolders()}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-[5px] text-[11px] border transition-colors ${
                includeSubfolders
                  ? 'border-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--clio-accent)] font-medium'
                  : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span className="truncate">{t('Include subfolders')}</span>
              <span className="font-mono text-[10px] tabular-nums">{sheets.length}</span>
            </button>
          )}
        </div>
      )}

      {creatingSheet && snapshot && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreateSheetSubmit();
          }}
          style={{ borderColor: 'var(--border-subtle)' }}
          className="p-2 border-b"
        >
          <input
            type="text"
            autoFocus
            data-testid="new-sheet-input"
            value={newSheetName}
            onChange={(e) => setNewSheetName(e.target.value)}
            onBlur={() => setCreatingSheet(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCreatingSheet(false);
            }}
            placeholder={t('New Sheet')}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--clio-accent)',
            }}
            className="w-full rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
          />
        </form>
      )}

      {renamingSheetPath && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRenameSubmit();
          }}
          style={{ borderColor: 'var(--border-subtle)' }}
          className="p-2 border-b"
        >
          <input
            type="text"
            autoFocus
            data-testid="rename-sheet-input"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => setRenamingSheetPath(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setRenamingSheetPath(null);
            }}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--clio-accent)',
            }}
            className="w-full rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
          />
        </form>
      )}

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-2">
        {!snapshot ? (
          <div className="px-2 py-6 text-center text-[12px] text-[var(--ink-muted)]">
            {t('Stage 0 Workbench Ready')}
          </div>
        ) : sheets.length === 0 ? (
          <div
            data-testid="sheetlist-empty-state"
            className="px-2 py-6 text-center text-[12px] text-[var(--ink-muted)] space-y-2"
          >
            <p>{activeFilter ? t('No sheets match this filter') : t('No sheets in this folder')}</p>
          </div>
        ) : (
          <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
            <div
              data-testid="sheetlist-virtual-container"
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const sheet = sheets[virtualRow.index];
                if (!sheet) return null;
                const isSelected = selectedSheetRelPath === sheet.rel_path;
                const isMultiSelected = selectedSheetPaths.includes(sheet.rel_path);
                return (
                  <div
                    key={sheet.rel_path}
                    data-index={virtualRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`,
                      paddingBottom: '6px',
                    }}
                  >
                    <SortableSheetCard
                      sheet={sheet}
                      index={virtualRow.index}
                      total={sheets.length}
                      isSelected={isSelected}
                      isMultiSelected={isMultiSelected}
                      dragEnabled={
                        Boolean(snapshot) && !includeSubfolders && quickSearchQuery.trim() === ''
                      }
                      canReorderManual={canReorderManual}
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
                      onStartRename={(s) => {
                        setRenamingSheetPath(s.rel_path);
                        setRenameValue(s.file_name);
                      }}
                      onTrash={(rel) => void trashItem(rel)}
                      onMoveStep={handleMoveStep}
                    />
                  </div>
                );
              })}
            </div>
          </SortableContext>
        )}
      </div>
    </section>
  );
});
