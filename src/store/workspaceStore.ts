import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type SavedSmartFilter,
  type SheetPreview,
  type SheetSummary,
  type SortRuleKind,
  type WorkspaceDeltaEvent,
  type WorkspaceSnapshot,
} from '../bridge/clioBridge';
import { t } from '../i18n';
import { useAppStore } from './appStore';
import { useEditorStore } from './editorStore';

export interface WorkspaceState {
  snapshot: WorkspaceSnapshot | null;
  selectedFolderRelPath: string | null;
  selectedSheetRelPath: string | null;
  selectedSheetPaths: string[];
  activePreview: SheetPreview | null;
  previewErrorCode: string | null;
  loadingWorkspace: boolean;
  loadingPreview: boolean;
  sortRulesByFolder: Record<string, SortRuleKind>;
  savedFilters: SavedSmartFilter[];
  activeFilterId: string | null;
  filterResultSheets: SheetSummary[] | null;
  quickSearchQuery: string;
  pickAndOpenWorkspace: () => Promise<void>;
  openWorkspace: (rootPath: string) => Promise<void>;
  restoreLastWorkspace: (rootPath: string) => Promise<void>;
  selectFolder: (folderRelPath: string | null) => void;
  selectSheet: (sheetRelPath: string) => Promise<void>;
  setSelectedSheetPaths: (paths: string[]) => void;
  setQuickSearchQuery: (query: string) => void;
  setFolderSortRule: (folderRelPath: string, rule: SortRuleKind) => Promise<void>;
  freezeSortAsManualOrder: (folderRelPath: string, orderedNames: string[]) => Promise<boolean>;
  reorderFolderEntries: (folderRelPath: string, orderedNames: string[]) => Promise<boolean>;
  moveSheetToFolder: (sourceRelPath: string, targetFolderRelPath: string) => Promise<boolean>;
  selectSmartFilter: (filterId: string | null) => Promise<void>;
  upsertSmartFilter: (filter: SavedSmartFilter) => Promise<boolean>;
  deleteSmartFilter: (filterId: string) => Promise<boolean>;
  createFolder: (parentRelPath: string, name: string) => Promise<boolean>;
  createSheet: (parentRelPath: string, name: string) => Promise<boolean>;
  renameItem: (relPath: string, newName: string) => Promise<boolean>;
  trashItem: (relPath: string) => Promise<boolean>;
  createBackupNow: () => Promise<boolean>;
  importNeoLibraryInteractive: () => Promise<boolean>;
  importManuscriptFilesInteractive: () => Promise<boolean>;
  applySnapshot: (snapshot: WorkspaceSnapshot) => void;
  applyDelta: (event: WorkspaceDeltaEvent) => Promise<void>;
  reset: () => void;
}

let deltaUnlisten: (() => void) | null = null;
let glueDeltaForwarder: ((event: WorkspaceDeltaEvent) => Promise<void>) | null = null;

export function registerGlueDeltaForwarder(
  fn: ((event: WorkspaceDeltaEvent) => Promise<void>) | null,
): void {
  glueDeltaForwarder = fn;
}

async function ensureDeltaSubscription(
  applyDelta: (event: WorkspaceDeltaEvent) => Promise<void>,
): Promise<void> {
  if (deltaUnlisten) return;
  try {
    deltaUnlisten = await clioBridge.onWorkspaceDelta((event) => {
      void applyDelta(event);
    });
  } catch {
    // Non-fatal in isolated test environments
  }
}

export function getVisibleSheets(
  snapshot: WorkspaceSnapshot | null,
  selectedFolderRelPath: string | null,
): SheetSummary[] {
  if (!snapshot) return [];
  if (selectedFolderRelPath === null) {
    return snapshot.sheets;
  }
  return snapshot.sheets.filter((s) => s.folder_rel_path === selectedFolderRelPath);
}

export function applySortRuleToSheets(
  sheets: SheetSummary[],
  rule: SortRuleKind,
): SheetSummary[] {
  if (rule === 'manual') return sheets;
  const copy = [...sheets];
  switch (rule) {
    case 'alpha_asc':
      copy.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
      break;
    case 'alpha_desc':
      copy.sort((a, b) => b.title.localeCompare(a.title, undefined, { numeric: true }));
      break;
    case 'modified_desc':
      copy.sort((a, b) => b.modified_ms - a.modified_ms);
      break;
    case 'word_count_desc':
      copy.sort((a, b) => b.word_count - a.word_count);
      break;
  }
  return copy;
}

export function getOrderedFilteredSheets(params: {
  snapshot: WorkspaceSnapshot | null;
  selectedFolderRelPath: string | null;
  activeFilterId: string | null;
  filterResultSheets: SheetSummary[] | null;
  sortRulesByFolder: Record<string, SortRuleKind>;
  quickSearchQuery: string;
}): SheetSummary[] {
  const {
    snapshot,
    selectedFolderRelPath,
    activeFilterId,
    filterResultSheets,
    sortRulesByFolder,
    quickSearchQuery,
  } = params;

  const base =
    activeFilterId && filterResultSheets !== null
      ? filterResultSheets
      : getVisibleSheets(snapshot, selectedFolderRelPath);

  const sortKey = activeFilterId ? '__filter__' : (selectedFolderRelPath ?? '');
  const rule = sortRulesByFolder[sortKey] ?? 'manual';
  const sorted = applySortRuleToSheets(base, rule);

  const needle = quickSearchQuery.trim().toLowerCase();
  if (!needle) return sorted;

  return sorted.filter((s) => {
    const kws = (s.metadata.keywords ?? []).join(' ').toLowerCase();
    return (
      s.title.toLowerCase().includes(needle) ||
      s.file_name.toLowerCase().includes(needle) ||
      s.excerpt.toLowerCase().includes(needle) ||
      kws.includes(needle)
    );
  });
}

async function hydrateWorkspaceAuxState(
  set: (partial: Partial<WorkspaceState>) => void,
): Promise<void> {
  try {
    const [filtersRes, sortRes] = await Promise.all([
      clioBridge.listSavedFilters(),
      clioBridge.getSortRules(),
    ]);
    const patch: Partial<WorkspaceState> = {};
    if (filtersRes.status === 'ok') {
      patch.savedFilters = filtersRes.data.filters;
      if (filtersRes.data.recovered_from_corruption) {
        toast.warning(t('Saved filters file was corrupted and reset safely'), { duration: 4500 });
      }
    }
    if (sortRes.status === 'ok') {
      const normalized: Record<string, SortRuleKind> = {};
      for (const [k, v] of Object.entries(sortRes.data.rules)) {
        if (v) normalized[k] = v;
      }
      patch.sortRulesByFolder = normalized;
    }
    if (Object.keys(patch).length > 0) {
      set(patch);
    }
  } catch {
    // Non-fatal in isolated test environments
  }
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  snapshot: null,
  selectedFolderRelPath: null,
  selectedSheetRelPath: null,
  selectedSheetPaths: [],
  activePreview: null,
  previewErrorCode: null,
  loadingWorkspace: false,
  loadingPreview: false,
  sortRulesByFolder: {},
  savedFilters: [],
  activeFilterId: null,
  filterResultSheets: null,
  quickSearchQuery: '',

  pickAndOpenWorkspace: async () => {
    const picked = await clioBridge.pickWorkspaceFolder();
    if (!picked) return;
    await get().openWorkspace(picked);
  },

  openWorkspace: async (rootPath: string) => {
    set({ loadingWorkspace: true });
    try {
      const res = await clioBridge.openWorkspace(rootPath);
      if (res.status === 'error') {
        toast.error(t(res.error.user_key), { duration: 4000 });
        set({ loadingWorkspace: false });
        return;
      }
      const snapshot = res.data;
      set({
        snapshot,
        selectedFolderRelPath: null,
        selectedSheetRelPath: null,
        selectedSheetPaths: [],
        activePreview: null,
        previewErrorCode: null,
        loadingWorkspace: false,
        activeFilterId: null,
        filterResultSheets: null,
        quickSearchQuery: '',
      });
      await ensureDeltaSubscription(get().applyDelta);
      await hydrateWorkspaceAuxState(set);
      useAppStore.getState().recordRecentWorkspace(snapshot.root_path);
      // Silent daily .zip backup in background (non-blocking)
      void clioBridge
        .backupRunDaily()
        .then((backupRes) => {
          if (
            backupRes.status === 'ok' &&
            backupRes.data &&
            backupRes.data.missed_files.length > 0
          ) {
            toast.info(
              `${t('Daily backup completed with skipped cloud files')}: ${backupRes.data.missed_files.length}`,
              { duration: 4000 },
            );
          }
        })
        .catch(() => {});
      if (snapshot.sheets.length > 0) {
        await get().selectSheet(snapshot.sheets[0].rel_path);
      }
    } catch {
      toast.error(t('Something unexpected occurred — your session remains active'));
      set({ loadingWorkspace: false });
    }
  },

  restoreLastWorkspace: async (rootPath: string) => {
    if (!rootPath.trim()) return;
    set({ loadingWorkspace: true });
    try {
      const res = await clioBridge.openWorkspace(rootPath);
      if (res.status === 'error') {
        set({
          snapshot: null,
          selectedFolderRelPath: null,
          selectedSheetRelPath: null,
          selectedSheetPaths: [],
          activePreview: null,
          previewErrorCode: null,
          loadingWorkspace: false,
        });
        return;
      }
      const snapshot = res.data;
      set({
        snapshot,
        selectedFolderRelPath: null,
        selectedSheetRelPath: null,
        selectedSheetPaths: [],
        activePreview: null,
        previewErrorCode: null,
        loadingWorkspace: false,
        activeFilterId: null,
        filterResultSheets: null,
        quickSearchQuery: '',
      });
      await ensureDeltaSubscription(get().applyDelta);
      await hydrateWorkspaceAuxState(set);
      useAppStore.getState().recordRecentWorkspace(snapshot.root_path);
      // Silent daily .zip backup in background (non-blocking)
      void clioBridge
        .backupRunDaily()
        .then((backupRes) => {
          if (
            backupRes.status === 'ok' &&
            backupRes.data &&
            backupRes.data.missed_files.length > 0
          ) {
            toast.info(
              `${t('Daily backup completed with skipped cloud files')}: ${backupRes.data.missed_files.length}`,
              { duration: 4000 },
            );
          }
        })
        .catch(() => {});
      if (snapshot.sheets.length > 0) {
        await get().selectSheet(snapshot.sheets[0].rel_path);
      }
    } catch {
      set({ snapshot: null, loadingWorkspace: false });
    }
  },

  selectFolder: (folderRelPath: string | null) => {
    set({
      selectedFolderRelPath: folderRelPath,
      activeFilterId: null,
      filterResultSheets: null,
      selectedSheetPaths: [],
    });
  },

  selectSheet: async (sheetRelPath: string) => {
    set({
      selectedSheetRelPath: sheetRelPath,
      selectedSheetPaths: [sheetRelPath],
      loadingPreview: true,
      previewErrorCode: null,
    });
    try {
      await useEditorStore.getState().openSheet(sheetRelPath);
      if (get().selectedSheetRelPath !== sheetRelPath) {
        return;
      }
      const ed = useEditorStore.getState();
      if (ed.errorCode) {
        set({
          activePreview: null,
          previewErrorCode: ed.errorCode,
          loadingPreview: false,
        });
        if (ed.errorCode !== 'SYNC_CLOUD_PLACEHOLDER') {
          toast.error(t('Requested file or folder was not found'), { duration: 4000 });
        }
        return;
      }
      set({
        activePreview: ed.summary
          ? { summary: ed.summary, body_markdown: ed.bodyMarkdown }
          : null,
        previewErrorCode: null,
        loadingPreview: false,
      });
    } catch {
      set({ activePreview: null, previewErrorCode: 'INTERNAL_UNEXPECTED', loadingPreview: false });
    }
  },

  setSelectedSheetPaths: (paths: string[]) => {
    set({ selectedSheetPaths: paths });
  },

  setQuickSearchQuery: (query: string) => {
    set({ quickSearchQuery: query });
  },

  setFolderSortRule: async (folderRelPath: string, rule: SortRuleKind) => {
    const prev = get().sortRulesByFolder;
    const next = { ...prev };
    if (rule === 'manual') {
      delete next[folderRelPath];
    } else {
      next[folderRelPath] = rule;
    }
    set({ sortRulesByFolder: next });
    const res = await clioBridge.setSortRule(folderRelPath, rule);
    if (res.status === 'error') {
      set({ sortRulesByFolder: prev });
      toast.error(t(res.error.user_key), { duration: 4000 });
    }
  },

  freezeSortAsManualOrder: async (folderRelPath: string, orderedNames: string[]) => {
    const ok = await get().reorderFolderEntries(folderRelPath, orderedNames);
    if (ok) {
      await get().setFolderSortRule(folderRelPath, 'manual');
    }
    return ok;
  },

  reorderFolderEntries: async (folderRelPath: string, orderedNames: string[]) => {
    const prevSnapshot = get().snapshot;
    if (!prevSnapshot) return false;

    // Optimistic reorder of sheets in that folder
    const pos = new Map(orderedNames.map((n, i) => [n, i]));
    const optimisticSheets = [...prevSnapshot.sheets].sort((a, b) => {
      if (a.folder_rel_path === folderRelPath && b.folder_rel_path === folderRelPath) {
        const pa = pos.get(a.file_name) ?? Number.MAX_SAFE_INTEGER;
        const pb = pos.get(b.file_name) ?? Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      return 0;
    });
    set({ snapshot: { ...prevSnapshot, sheets: optimisticSheets } });

    const res = await clioBridge.setFolderOrder(folderRelPath, orderedNames);
    if (res.status === 'error') {
      set({ snapshot: prevSnapshot });
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set({ snapshot: res.data });
    return true;
  },

  moveSheetToFolder: async (sourceRelPath: string, targetFolderRelPath: string) => {
    const ed = useEditorStore.getState();
    if (ed.relPath === sourceRelPath && ed.isDirty && !ed.readOnly) {
      await ed.flushActiveSheet();
    }

    const res = await clioBridge.moveItem(sourceRelPath, targetFolderRelPath);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }

    const { selectedSheetRelPath } = get();
    set({ snapshot: res.data.snapshot });

    if (res.data.renamed_on_collision) {
      const newName = res.data.new_rel_path.split('/').pop() ?? res.data.new_rel_path;
      toast.info(`${t('Moved and renamed to avoid collision')}: ${newName}`, { duration: 4000 });
    }

    if (selectedSheetRelPath === sourceRelPath) {
      await get().selectSheet(res.data.new_rel_path);
    }
    return true;
  },

  selectSmartFilter: async (filterId: string | null) => {
    if (!filterId) {
      set({ activeFilterId: null, filterResultSheets: null });
      return;
    }
    const target = get().savedFilters.find((f) => f.id === filterId);
    if (!target) return;
    set({ activeFilterId: filterId, selectedSheetPaths: [] });
    const res = await clioBridge.querySmartFilter(target.query);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return;
    }
    set({ filterResultSheets: res.data });
  },

  upsertSmartFilter: async (filter: SavedSmartFilter) => {
    const prev = get().savedFilters;
    const exists = prev.some((f) => f.id === filter.id);
    const next = exists ? prev.map((f) => (f.id === filter.id ? filter : f)) : [...prev, filter];
    const res = await clioBridge.saveAllFilters(next);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set({ savedFilters: res.data.filters });
    if (get().activeFilterId === filter.id) {
      await get().selectSmartFilter(filter.id);
    }
    return true;
  },

  deleteSmartFilter: async (filterId: string) => {
    const next = get().savedFilters.filter((f) => f.id !== filterId);
    const res = await clioBridge.saveAllFilters(next);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    const wasActive = get().activeFilterId === filterId;
    set({
      savedFilters: res.data.filters,
      activeFilterId: wasActive ? null : get().activeFilterId,
      filterResultSheets: wasActive ? null : get().filterResultSheets,
    });
    return true;
  },

  createFolder: async (parentRelPath: string, name: string) => {
    const res = await clioBridge.createFolder(parentRelPath, name);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set({ snapshot: res.data });
    return true;
  },

  createSheet: async (parentRelPath: string, name: string) => {
    const res = await clioBridge.createSheet(parentRelPath, name);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set({ snapshot: res.data.snapshot });
    await get().selectSheet(res.data.created_rel_path);
    return true;
  },

  renameItem: async (relPath: string, newName: string) => {
    const res = await clioBridge.renameItem(relPath, newName);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    const { selectedSheetRelPath, selectedFolderRelPath } = get();
    set({
      snapshot: res.data.snapshot,
      selectedFolderRelPath:
        selectedFolderRelPath === relPath ? res.data.new_rel_path : selectedFolderRelPath,
    });
    if (selectedSheetRelPath === relPath) {
      await get().selectSheet(res.data.new_rel_path);
    }
    return true;
  },

  trashItem: async (relPath: string) => {
    const res = await clioBridge.trashItem(relPath);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4500 });
      return false;
    }
    const { selectedSheetRelPath, selectedFolderRelPath } = get();
    const sheetRemoved =
      selectedSheetRelPath === relPath ||
      Boolean(selectedSheetRelPath?.startsWith(`${relPath}/`));
    const folderRemoved =
      selectedFolderRelPath === relPath ||
      Boolean(selectedFolderRelPath?.startsWith(`${relPath}/`));

    set({
      snapshot: res.data,
      selectedFolderRelPath: folderRemoved ? null : selectedFolderRelPath,
      selectedSheetRelPath: sheetRemoved ? null : selectedSheetRelPath,
      selectedSheetPaths: get().selectedSheetPaths.filter(
        (p) => p !== relPath && !p.startsWith(`${relPath}/`),
      ),
      activePreview: sheetRemoved ? null : get().activePreview,
      previewErrorCode: sheetRemoved ? null : get().previewErrorCode,
    });
    return true;
  },

  applySnapshot: (snapshot: WorkspaceSnapshot) => {
    set({ snapshot });
  },

  createBackupNow: async () => {
    const res = await clioBridge.backupCreateNow();
    if (res.status === 'error') {
      toast.error(t(res.error.user_key) || res.error.message, { duration: 4500 });
      return false;
    }
    const detail =
      res.data.missed_files.length > 0
        ? ` (${res.data.missed_files.length} ${t('skipped')})`
        : '';
    toast.success(`${t('Backup created')}: ${res.data.file_name}${detail}`, { duration: 4000 });
    return true;
  },

  importNeoLibraryInteractive: async () => {
    const sourceDir = await clioBridge.pickWorkspaceFolder();
    if (!sourceDir) return false;
    const targetDir = await clioBridge.pickWorkspaceFolder();
    if (!targetDir) return false;
    const res = await clioBridge.importNeoLibrary(sourceDir, targetDir);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key) || res.error.message, { duration: 5000 });
      return false;
    }
    toast.success(
      `${t('NEO library migrated')}: ${res.data.books_imported} ${t('books')}, ${res.data.created_sheets.length} ${t('sheets')}`,
      { duration: 5000 },
    );
    await get().openWorkspace(res.data.target_path);
    return true;
  },

  importManuscriptFilesInteractive: async () => {
    const files = await clioBridge.pickManuscriptFiles();
    if (!files || files.length === 0) return false;
    const targetFolder = get().selectedFolderRelPath ?? '';
    const res = await clioBridge.importManuscriptFiles(files, targetFolder);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key) || res.error.message, { duration: 5000 });
      return false;
    }
    toast.success(
      `${t('Imported sheets')}: ${res.data.created_sheets.length}`,
      { duration: 4000 },
    );
    const root = get().snapshot?.root_path;
    if (root) {
      await get().openWorkspace(root);
    }
    return true;
  },

  applyDelta: async (event: WorkspaceDeltaEvent) => {
    const currentSelected = get().selectedSheetRelPath;
    const stillExists = currentSelected
      ? event.snapshot.sheets.some((s) => s.rel_path === currentSelected)
      : false;

    set({
      snapshot: event.snapshot,
      selectedSheetRelPath: stillExists ? currentSelected : null,
      activePreview: stillExists ? get().activePreview : null,
      previewErrorCode: stillExists ? get().previewErrorCode : null,
    });

    if (get().activeFilterId) {
      await get().selectSmartFilter(get().activeFilterId);
    }

    if (glueDeltaForwarder) {
      await glueDeltaForwarder(event);
    }

    if (currentSelected && stillExists && event.changed_paths.includes(currentSelected)) {
      await useEditorStore.getState().handleExternalSheetChange(currentSelected);
      const ed = useEditorStore.getState();
      if (ed.summary) {
        set({
          activePreview: { summary: ed.summary, body_markdown: ed.bodyMarkdown },
        });
      }
    }
  },

  reset: () => {
    if (deltaUnlisten) {
      deltaUnlisten();
      deltaUnlisten = null;
    }
    useEditorStore.getState().reset();
    set({
      snapshot: null,
      selectedFolderRelPath: null,
      selectedSheetRelPath: null,
      selectedSheetPaths: [],
      activePreview: null,
      previewErrorCode: null,
      loadingWorkspace: false,
      loadingPreview: false,
      sortRulesByFolder: {},
      savedFilters: [],
      activeFilterId: null,
      filterResultSheets: null,
      quickSearchQuery: '',
    });
  },
}));
