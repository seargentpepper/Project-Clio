import {
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  FolderInput,
  History,
  ListOrdered,
  Tag,
  Trash2,
  FileText,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SheetSummary } from '../../bridge/clioBridge';
import { t } from '../../i18n';

export type SequenceDirection = 'first' | 'prev' | 'next' | 'last';

export interface FolderOption {
  relPath: string;
  label: string;
}

export interface CardContextMenuProps {
  sheet: SheetSummary;
  x: number;
  y: number;
  canSequence: boolean;
  folders: FolderOption[];
  selectedCount: number;
  onClose: () => void;
  onOpenInEditor: (relPath: string) => void;
  onOpenInSplitView: (relPath: string) => void;
  onNewCardAfter: (relPath: string) => void;
  onDuplicate: (relPath: string) => void;
  onSequence: (relPath: string, direction: SequenceDirection) => void;
  onMoveToFolder: (relPath: string, targetFolderRelPath: string) => void;
  onChangeStatus: (relPath: string, status: string | null) => void;
  onStartRename: (relPath: string) => void;
  onSaveVersion: (relPath: string) => void;
  onExportSheet: (relPath: string) => void;
  onTrash: (relPath: string) => void;
}

type SubmenuKind = 'sequence' | 'move' | 'status' | null;

const STATUS_OPTIONS: Array<{ value: string | null; labelKey: string; testId: string }> = [
  { value: 'idea', labelKey: 'Idea', testId: 'card-menu-status-idea' },
  { value: 'draft', labelKey: 'Draft', testId: 'card-menu-status-draft' },
  { value: 'revision', labelKey: 'Revision', testId: 'card-menu-status-revision' },
  { value: 'final', labelKey: 'Final', testId: 'card-menu-status-final' },
  { value: null, labelKey: 'No status', testId: 'card-menu-status-clear' },
];

export function CardContextMenu({
  sheet,
  x,
  y,
  canSequence,
  folders,
  selectedCount,
  onClose,
  onOpenInEditor,
  onOpenInSplitView,
  onNewCardAfter,
  onDuplicate,
  onSequence,
  onMoveToFolder,
  onChangeStatus,
  onStartRename,
  onSaveVersion,
  onExportSheet,
  onTrash,
}: CardContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [openSub, setOpenSub] = useState<SubmenuKind>(null);

  const readOnly = sheet.frontmatter_malformed || sheet.is_cloud_placeholder;
  const disabledReason = sheet.is_cloud_placeholder
    ? t('This file is stored in the cloud and not yet downloaded locally')
    : sheet.frontmatter_malformed
      ? t('Read-only until YAML is repaired')
      : undefined;

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [onClose]);

  const clampedLeft = typeof window !== 'undefined' ? Math.min(x, Math.max(8, window.innerWidth - 260)) : x;
  const clampedTop = typeof window !== 'undefined' ? Math.min(y, Math.max(8, window.innerHeight - 380)) : y;

  const itemCls =
    'w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-[5px] text-[12px] text-left text-[var(--ink-primary)] hover:bg-[var(--bg-active)] disabled:opacity-40 disabled:pointer-events-none';

  return (
    <div
      ref={menuRef}
      role="menu"
      data-testid="card-context-menu"
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
      className="fixed z-50 w-[240px] rounded-[8px] border p-1 shadow-xl space-y-0.5 select-none"
    >
      {selectedCount > 1 && (
        <div
          style={{ borderColor: 'var(--border-subtle)' }}
          className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--clio-accent)] border-b mb-1"
        >
          {selectedCount} {t('selected')}
        </div>
      )}

      <button
        type="button"
        role="menuitem"
        className={itemCls}
        onClick={() => {
          onOpenInEditor(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Open in Editor')}</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        className={itemCls}
        onClick={() => {
          onOpenInSplitView(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <Columns2 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Open in Split View')}</span>
        </span>
      </button>

      <div style={{ backgroundColor: 'var(--border-hairline)' }} className="my-1 h-px" />

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-new-after"
        className={itemCls}
        onClick={() => {
          onNewCardAfter(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <FilePlus2 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('New Card After')}</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-duplicate"
        disabled={readOnly}
        title={disabledReason}
        className={itemCls}
        onClick={() => {
          onDuplicate(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Duplicate Sheet')}</span>
        </span>
      </button>

      <div style={{ backgroundColor: 'var(--border-hairline)' }} className="my-1 h-px" />

      <div className="relative">
        <button
          type="button"
          role="menuitem"
          data-testid="card-menu-sequence-trigger"
          disabled={!canSequence}
          onClick={() => setOpenSub((prev) => (prev === 'sequence' ? null : 'sequence'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ListOrdered className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>{t('Sequence')}</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
        </button>
        {openSub === 'sequence' && canSequence && (
          <div
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            className="mt-0.5 ml-2 rounded-[6px] border p-1 space-y-0.5 shadow-md"
          >
            {(
              [
                ['first', 'Move to First'],
                ['prev', 'Move Before'],
                ['next', 'Move After'],
                ['last', 'Move to Last'],
              ] as Array<[SequenceDirection, string]>
            ).map(([dir, labelKey]) => (
              <button
                key={dir}
                type="button"
                role="menuitem"
                data-testid={`card-menu-seq-${dir}`}
                className={itemCls}
                onClick={() => {
                  onSequence(sheet.rel_path, dir);
                  onClose();
                }}
              >
                <span>{t(labelKey)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          role="menuitem"
          data-testid="card-menu-move-trigger"
          disabled={sheet.is_cloud_placeholder}
          title={sheet.is_cloud_placeholder ? disabledReason : undefined}
          onClick={() => setOpenSub((prev) => (prev === 'move' ? null : 'move'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <FolderInput className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>{t('Move to Folder')}</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
        </button>
        {openSub === 'move' && (
          <div
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            className="mt-0.5 ml-2 max-h-[160px] overflow-y-auto rounded-[6px] border p-1 space-y-0.5 shadow-md"
          >
            {folders.map((folder) => (
              <button
                key={folder.relPath}
                type="button"
                role="menuitem"
                data-testid={`card-menu-move-target-${folder.relPath}`}
                disabled={folder.relPath === sheet.folder_rel_path}
                className={itemCls}
                onClick={() => {
                  onMoveToFolder(sheet.rel_path, folder.relPath);
                  onClose();
                }}
              >
                <span className="truncate">{folder.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          role="menuitem"
          data-testid="card-menu-status-trigger"
          disabled={readOnly}
          title={disabledReason}
          onClick={() => setOpenSub((prev) => (prev === 'status' ? null : 'status'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>{t('Status')}</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
        </button>
        {openSub === 'status' && !readOnly && (
          <div
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            className="mt-0.5 ml-2 rounded-[6px] border p-1 space-y-0.5 shadow-md"
          >
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.testId}
                type="button"
                role="menuitem"
                data-testid={opt.testId}
                className={itemCls}
                onClick={() => {
                  onChangeStatus(sheet.rel_path, opt.value);
                  onClose();
                }}
              >
                <span>{t(opt.labelKey)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ backgroundColor: 'var(--border-hairline)' }} className="my-1 h-px" />

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-rename"
        className={itemCls}
        onClick={() => {
          onStartRename(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <Edit3 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Rename')}</span>
        </span>
        <kbd className="font-mono text-[10px] text-[var(--ink-muted)]">F2</kbd>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-snapshot"
        disabled={readOnly}
        title={disabledReason}
        className={itemCls}
        onClick={() => {
          onSaveVersion(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <History className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Save Version')}</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-export"
        className={itemCls}
        onClick={() => {
          onExportSheet(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <Download className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Export This Sheet…')}</span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        data-testid="card-menu-trash"
        className={`${itemCls} text-red-600 dark:text-red-400`}
        onClick={() => {
          onTrash(sheet.rel_path);
          onClose();
        }}
      >
        <span className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>{t('Move to Trash')}</span>
        </span>
      </button>
    </div>
  );
}
