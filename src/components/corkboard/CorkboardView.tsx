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
import { AlertTriangle, CloudOff, GripVertical, LayoutGrid, X } from 'lucide-react';
import { memo, useMemo } from 'react';
import { toast } from 'sonner';
import type { SheetSummary } from '../../bridge/clioBridge';
import { formatNumber, t } from '../../i18n';
import { useInspectorStore } from '../../store/inspectorStore';
import { useWorkbenchViewStore } from '../../store/workbenchViewStore';
import { getOrderedFilteredSheets, useWorkspaceStore } from '../../store/workspaceStore';

const STATUS_RIBBON_COLOR: Record<string, string> = {
  idea: '#8E8E93',
  draft: '#0A84FF',
  revision: '#FF9F0A',
  final: '#30D158',
};

interface CorkboardCardProps {
  sheet: SheetSummary;
  dragEnabled: boolean;
  onUpdateSynopsis: (relPath: string, synopsis: string) => void;
  onOpenSheet: (relPath: string) => void;
}

const CorkboardCard = memo(function CorkboardCard({
  sheet,
  dragEnabled,
  onUpdateSynopsis,
  onOpenSheet,
}: CorkboardCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sheet.rel_path,
    disabled: !dragEnabled,
  });

  const statusKey = (sheet.metadata.status ?? '').toLowerCase();
  const ribbonColor = STATUS_RIBBON_COLOR[statusKey] ?? 'var(--border-hairline)';
  const readOnly = sheet.frontmatter_malformed || sheet.is_cloud_placeholder;

  return (
    <article
      ref={setNodeRef}
      data-testid={`corkboard-card-${sheet.rel_path}`}
      onDoubleClick={() => onOpenSheet(sheet.rel_path)}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
      className="rounded-[8px] border shadow-sm flex flex-col overflow-hidden hover:border-[var(--clio-accent)] transition-colors"
    >
      {/* Status ribbon */}
      <div style={{ backgroundColor: ribbonColor }} className="h-1 w-full shrink-0" />

      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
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
            <h3 className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
              {sheet.title}
            </h3>
          </div>
          <span className="text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
            {formatNumber(sheet.word_count)} {t('words')}
          </span>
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

        <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-0.5">
          <span className="uppercase tracking-wider">{sheet.metadata.status || t('No status')}</span>
          <button
            type="button"
            onClick={() => onOpenSheet(sheet.rel_path)}
            className="text-[var(--clio-accent)] hover:underline"
          >
            {t('Open')}
          </button>
        </div>
      </div>
    </article>
  );
});

export const CorkboardView = memo(function CorkboardView() {
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const activeFilterId = useWorkspaceStore((s) => s.activeFilterId);
  const filterResultSheets = useWorkspaceStore((s) => s.filterResultSheets);
  const sortRulesByFolder = useWorkspaceStore((s) => s.sortRulesByFolder);
  const quickSearchQuery = useWorkspaceStore((s) => s.quickSearchQuery);
  const selectSheet = useWorkspaceStore((s) => s.selectSheet);
  const reorderFolderEntries = useWorkspaceStore((s) => s.reorderFolderEntries);

  const updateSheetMeta = useInspectorStore((s) => s.updateSheetMeta);
  const setCorkboardOpen = useWorkbenchViewStore((s) => s.setCorkboardOpen);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const sheets = useMemo(
    () =>
      getOrderedFilteredSheets({
        snapshot,
        selectedFolderRelPath,
        activeFilterId,
        filterResultSheets,
        sortRulesByFolder,
        quickSearchQuery,
      }),
    [
      snapshot,
      selectedFolderRelPath,
      activeFilterId,
      filterResultSheets,
      sortRulesByFolder,
      quickSearchQuery,
    ],
  );

  const folderKey = selectedFolderRelPath ?? '';
  const currentSort = sortRulesByFolder[folderKey] ?? 'manual';
  const canDragReorder = Boolean(snapshot) && !activeFilterId && selectedFolderRelPath !== null;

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

  return (
    <main
      data-testid="corkboard-view"
      style={{
        backgroundColor: 'var(--bg-stage)',
        fontFamily: 'var(--font-ui)',
      }}
      className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)]" />
          <h1 className="text-[14px] font-semibold text-[var(--ink-primary)]">
            {t('Corkboard')} — {selectedFolderRelPath || snapshot?.root_name || t('All Sheets')}
          </h1>
          <span className="text-[12px] text-[var(--ink-muted)] tabular-nums">
            ({sheets.length})
          </span>
        </div>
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
    </main>
  );
});
