import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type ExportCleanOptions,
  type ExportFormat,
  type ExportMetadata,
  type ExportPreviewResult,
  type ExportProgressEvent,
  type ExportRequest,
  type ExportStyleId,
  type HtmlMode,
  type PageOrientation,
  type PaperSize,
} from '../bridge/clioBridge';
import { t } from '../i18n';
import { useEditorStore } from './editorStore';
import { useGlueStore } from './glueStore';
import { useWorkbenchViewStore } from './workbenchViewStore';
import { getOrderedFilteredSheets, useWorkspaceStore } from './workspaceStore';

export type ExportScopeMode = 'sheet' | 'group';

const DEFAULT_CLEAN: ExportCleanOptions = {
  strip_comments: true,
  strip_inline_notes: true,
  include_sheet_titles: false,
  include_synopsis: false,
  chapter_breaks: true,
  plain_text_keep_markdown: false,
};

const DEFAULT_METADATA: ExportMetadata = {
  title: null,
  author: null,
  publisher: null,
  language: null,
  copyright: null,
  isbn: null,
  cover_rel_path: null,
  bibliography_rel_path: null,
};

export interface FormatFileSpec {
  extension: string;
  filterName: string;
  extensions: string[];
}

export function getFormatFileSpec(format: ExportFormat): FormatFileSpec {
  switch (format) {
    case 'pdf':
      return { extension: 'pdf', filterName: 'PDF Document', extensions: ['pdf'] };
    case 'epub':
      return { extension: 'epub', filterName: 'EPUB E-Book', extensions: ['epub'] };
    case 'docx':
      return { extension: 'docx', filterName: 'Word Document', extensions: ['docx'] };
    case 'html':
      return { extension: 'html', filterName: 'HTML Document', extensions: ['html', 'htm'] };
    case 'rtf':
      return { extension: 'rtf', filterName: 'Rich Text Format', extensions: ['rtf'] };
    case 'markdown':
      return { extension: 'md', filterName: 'Markdown', extensions: ['md', 'markdown'] };
    case 'text_bundle':
      return { extension: 'textbundle', filterName: 'TextBundle', extensions: ['textbundle'] };
    case 'text_pack':
      return { extension: 'textpack', filterName: 'TextPack', extensions: ['textpack'] };
    case 'plain_text':
      return { extension: 'txt', filterName: 'Plain Text', extensions: ['txt'] };
  }
}

export function formatExportIpcError(err: unknown): string {
  if (typeof err === 'string') {
    const trimmed = err.trim();
    if (trimmed) return trimmed;
  } else if (err && typeof err === 'object') {
    const obj = err as { user_key?: unknown; message?: unknown };
    if (typeof obj.user_key === 'string' && obj.user_key.trim()) {
      const translated = t(obj.user_key);
      if (translated && translated.trim()) return translated;
    }
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message.trim();
    }
  }
  return t('Export preview failed');
}

function sanitizeFileStem(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'manuscript';
}

async function flushAllDirtyEditors(): Promise<void> {
  try {
    await useEditorStore.getState().flushActiveSheet();
  } catch {
    // Non-fatal
  }
  try {
    await useGlueStore.getState().flushAllDirty();
  } catch {
    // Non-fatal
  }
  try {
    await useWorkbenchViewStore.getState().flushSecondarySheet();
  } catch {
    // Non-fatal
  }
}

export function resolveExportScopePaths(scopeMode: ExportScopeMode): {
  relPaths: string[];
  label: string;
} {
  const glue = useGlueStore.getState();
  const ws = useWorkspaceStore.getState();
  const editor = useEditorStore.getState();
  const visibleGroup = getOrderedFilteredSheets(ws);

  if (scopeMode === 'group') {
    if (glue.active && glue.orderedPaths.length > 0) {
      return {
        relPaths: [...glue.orderedPaths],
        label: glue.title || ws.snapshot?.root_name || 'Manuscript',
      };
    }
    if (visibleGroup.length > 0) {
      return {
        relPaths: visibleGroup.map((s) => s.rel_path),
        label: ws.selectedFolderRelPath
          ? ws.selectedFolderRelPath.split('/').pop() || ws.selectedFolderRelPath
          : ws.snapshot?.root_name || 'Manuscript',
      };
    }
  }

  const activeRel = editor.relPath ?? ws.selectedSheetRelPath;
  if (activeRel) {
    const summary = ws.snapshot?.sheets.find((s) => s.rel_path === activeRel);
    return {
      relPaths: [activeRel],
      label: summary?.title || activeRel.split('/').pop()?.replace(/\.(md|markdown)$/i, '') || 'Sheet',
    };
  }

  if (visibleGroup.length > 0) {
    return {
      relPaths: [visibleGroup[0].rel_path],
      label: visibleGroup[0].title,
    };
  }

  return { relPaths: [], label: ws.snapshot?.root_name || 'Manuscript' };
}

export interface ExportState {
  open: boolean;
  scopeMode: ExportScopeMode;
  format: ExportFormat;
  styleId: ExportStyleId;
  paperSize: PaperSize;
  orientation: PageOrientation;
  htmlMode: HtmlMode;
  clean: ExportCleanOptions;
  metadata: ExportMetadata;
  preview: ExportPreviewResult | null;
  loadingPreview: boolean;
  exporting: boolean;
  progress: ExportProgressEvent | null;
  lastSavedPath: string | null;
  error: string | null;
  customSheetRelPaths: string[] | null;
  openExport: (preferredScope?: ExportScopeMode) => Promise<void>;
  openExportForSheets: (relPaths: string[]) => Promise<void>;
  closeExport: () => void;
  setScopeMode: (mode: ExportScopeMode) => void;
  setFormat: (format: ExportFormat) => void;
  setStyleId: (styleId: ExportStyleId) => void;
  setPaperSize: (paperSize: PaperSize) => void;
  setOrientation: (orientation: PageOrientation) => void;
  setHtmlMode: (htmlMode: HtmlMode) => void;
  patchClean: (patch: Partial<ExportCleanOptions>) => void;
  patchMetadata: (patch: Partial<ExportMetadata>) => void;
  buildRequest: () => ExportRequest;
  refreshPreview: (flushFirst?: boolean) => Promise<void>;
  saveExportToFile: () => Promise<boolean>;
  copyExportToClipboard: () => Promise<boolean>;
  reset: () => void;
}

let previewSeq = 0;
let progressUnlisten: (() => void) | null = null;

async function ensureProgressListener(
  onProgress: (ev: ExportProgressEvent) => void,
): Promise<void> {
  if (progressUnlisten) return;
  try {
    progressUnlisten = await clioBridge.onExportProgress(onProgress);
  } catch {
    // Non-fatal in isolated test environments
  }
}

export const useExportStore = create<ExportState>((set, get) => ({
  open: false,
  scopeMode: 'sheet',
  format: 'pdf',
  styleId: 'academic_apa_7',
  paperSize: 'a4',
  orientation: 'portrait',
  htmlMode: 'full_document',
  clean: { ...DEFAULT_CLEAN },
  metadata: { ...DEFAULT_METADATA },
  preview: null,
  loadingPreview: false,
  exporting: false,
  progress: null,
  lastSavedPath: null,
  error: null,
  customSheetRelPaths: null,

  openExport: async (preferredScope) => {
    const glue = useGlueStore.getState();
    const scopeMode: ExportScopeMode = preferredScope ?? (glue.active ? 'group' : 'sheet');
    set({
      open: true,
      scopeMode,
      customSheetRelPaths: null,
      error: null,
      lastSavedPath: null,
      progress: null,
    });
    await ensureProgressListener((ev) => {
      set({ progress: ev });
    });
    await get().refreshPreview(true);
  },

  openExportForSheets: async (relPaths) => {
    const scopeMode: ExportScopeMode = relPaths.length > 1 ? 'group' : 'sheet';
    set({
      open: true,
      scopeMode,
      customSheetRelPaths: relPaths,
      error: null,
      lastSavedPath: null,
      progress: null,
    });
    await ensureProgressListener((ev) => {
      set({ progress: ev });
    });
    await get().refreshPreview(true);
  },

  closeExport: () => {
    set({ open: false, customSheetRelPaths: null, progress: null, error: null });
  },

  setScopeMode: (scopeMode) => {
    set({ scopeMode, customSheetRelPaths: null, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  setFormat: (format) => {
    const currentStyle = get().styleId;
    let nextStyle = currentStyle;
    if (format === 'epub' && !currentStyle.startsWith('epub_')) {
      nextStyle = 'epub_classic';
    } else if (format !== 'epub' && currentStyle.startsWith('epub_')) {
      nextStyle = 'academic_apa_7';
    }
    set({ format, styleId: nextStyle, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  setStyleId: (styleId) => {
    const nextPaper = styleId === 'novel_print_6x_9' ? 'kdp_6x_9' : get().paperSize;
    set({ styleId, paperSize: nextPaper, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  setPaperSize: (paperSize) => {
    set({ paperSize, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  setOrientation: (orientation) => {
    set({ orientation, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  setHtmlMode: (htmlMode) => {
    set({ htmlMode, lastSavedPath: null });
    void get().refreshPreview(false);
  },

  patchClean: (patch) => {
    set((state) => ({
      clean: { ...state.clean, ...patch },
      lastSavedPath: null,
    }));
    void get().refreshPreview(false);
  },

  patchMetadata: (patch) => {
    set((state) => ({
      metadata: { ...state.metadata, ...patch },
      lastSavedPath: null,
    }));
    void get().refreshPreview(false);
  },

  buildRequest: () => {
    const s = get();
    const relPaths =
      s.customSheetRelPaths && s.customSheetRelPaths.length > 0
        ? s.customSheetRelPaths
        : resolveExportScopePaths(s.scopeMode).relPaths;
    return {
      scope_rel_paths: relPaths,
      format: s.format,
      style_id: s.styleId,
      paper_size: s.paperSize,
      orientation: s.orientation,
      html_mode: s.htmlMode,
      clean: { ...s.clean },
      metadata: {
        title: s.metadata.title?.trim() || null,
        author: s.metadata.author?.trim() || null,
        publisher: s.metadata.publisher?.trim() || null,
        language: s.metadata.language?.trim() || null,
        copyright: s.metadata.copyright?.trim() || null,
        isbn: s.metadata.isbn?.trim() || null,
        cover_rel_path: s.metadata.cover_rel_path?.trim() || null,
        bibliography_rel_path: s.metadata.bibliography_rel_path?.trim() || null,
      },
    };
  },

  refreshPreview: async (flushFirst = false) => {
    if (flushFirst) {
      await flushAllDirtyEditors();
    }
    const req = get().buildRequest();
    if (req.scope_rel_paths.length === 0) {
      set({
        preview: null,
        loadingPreview: false,
        error: t('Select a sheet or folder before exporting'),
      });
      return;
    }

    const seq = ++previewSeq;
    set({ loadingPreview: true, error: null });

    try {
      const res = await clioBridge.renderExportPreview(req);
      if (seq !== previewSeq) return;

      if (res.status === 'ok') {
        set({ preview: res.data, loadingPreview: false, error: null });
      } else {
        set({
          preview: null,
          loadingPreview: false,
          error: formatExportIpcError(res.error),
        });
      }
    } catch (err) {
      if (seq !== previewSeq) return;
      set({
        preview: null,
        loadingPreview: false,
        error: formatExportIpcError(err),
      });
    }
  },

  saveExportToFile: async () => {
    await flushAllDirtyEditors();
    const state = get();
    const req = state.buildRequest();
    if (req.scope_rel_paths.length === 0) {
      toast.error(t('Select a sheet or folder before exporting'));
      return false;
    }

    const { label } = resolveExportScopePaths(state.scopeMode);
    const stem = sanitizeFileStem(state.metadata.title?.trim() || label);
    const spec = getFormatFileSpec(state.format);
    const defaultName = `${stem}.${spec.extension}`;

    const chosenPath = await clioBridge.pickExportSavePath(
      defaultName,
      spec.filterName,
      spec.extensions,
    );
    if (!chosenPath) {
      return false;
    }

    set({
      exporting: true,
      error: null,
      progress: { stage: 'assembling', percent: 10, detail: t('Preparing manuscript…') },
    });
    try {
      const res = await clioBridge.writeExportFile(req, chosenPath);
      if (res.status === 'ok') {
        set({
          exporting: false,
          lastSavedPath: res.data.output_path,
          progress: { stage: 'done', percent: 100, detail: t('Export complete') },
        });
        toast.success(`${t('Exported successfully')}: ${res.data.output_path}`, {
          duration: 4500,
        });
        return true;
      }

      const msg = formatExportIpcError(res.error);
      set({ exporting: false, error: msg, progress: null });
      toast.error(msg, { duration: 5000 });
      return false;
    } catch (err) {
      const msg = formatExportIpcError(err);
      set({ exporting: false, error: msg, progress: null });
      toast.error(msg, { duration: 5000 });
      return false;
    }
  },

  copyExportToClipboard: async () => {
    if (!get().preview) {
      await get().refreshPreview(true);
    }
    const text = get().preview?.copy_text;
    if (text == null) {
      toast.error(t('Nothing to copy'));
      return false;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        toast.success(t('Copied to clipboard'), { duration: 2500 });
        return true;
      }
      toast.error(t('Clipboard is not available in this environment'));
      return false;
    } catch {
      toast.error(t('Could not copy to clipboard'));
      return false;
    }
  },

  reset: () => {
    previewSeq += 1;
    set({
      open: false,
      scopeMode: 'sheet',
      format: 'pdf',
      styleId: 'academic_apa_7',
      paperSize: 'a4',
      orientation: 'portrait',
      htmlMode: 'full_document',
      clean: { ...DEFAULT_CLEAN },
      metadata: { ...DEFAULT_METADATA },
      preview: null,
      loadingPreview: false,
      exporting: false,
      progress: null,
      lastSavedPath: null,
      error: null,
    });
  },
}));
