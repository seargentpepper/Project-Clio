import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type FolderNode,
  type MountedWorkspaceSnapshot,
  type SavedSmartFilter,
  type SessionRootsPayload,
  type SheetPreview,
  type SheetSummary,
  type SortRuleKind,
  type WorkspaceDeltaEvent,
  type WorkspaceSnapshot,
} from '../bridge/clioBridge';
import { t } from '../i18n';
import { useAppStore } from './appStore';
import { useEditorStore } from './editorStore';

export interface RootLifecycleHook {
  flushForRoot: (rootId: string, mountedRoots: MountedWorkspaceSnapshot[]) => Promise<boolean>;
  cleanupForRoot: (rootId: string, mountedRoots: MountedWorkspaceSnapshot[]) => void;
}

export interface WorkspaceState {
  snapshot: WorkspaceSnapshot | null;
  mountedRoots: MountedWorkspaceSnapshot[];
  activeRootId: string | null;
  selectedFolderRelPath: string | null;
  selectedSheetRelPath: string | null;
  selectedSheetPaths: string[];
  activePreview: SheetPreview | null;
  previewErrorCode: string | null;
  loadingWorkspace: boolean;
  loadingPreview: boolean;
  loadingFolderRelPath: string | null;
  includeSubfolders: boolean;
  sortRulesByFolder: Record<string, SortRuleKind>;
  savedFilters: SavedSmartFilter[];
  activeFilterId: string | null;
  filterResultSheets: SheetSummary[] | null;
  quickSearchQuery: string;
  pickAndOpenWorkspace: () => Promise<void>;
  openWorkspace: (rootPath: string) => Promise<void>;
  pickAndMountFolder: () => Promise<boolean>;
  mountFolder: (rootPath: string) => Promise<boolean>;
  unmountFolder: (rootId: string) => Promise<boolean>;
  applySessionRoots: (session: SessionRootsPayload) => WorkspaceSnapshot | null;
  restoreLastWorkspace: (rootPath: string) => Promise<void>;
  loadFolder: (folderRelPath: string, recursive?: boolean) => Promise<void>;
  selectFolder: (folderRelPath: string | null) => void;
  toggleIncludeSubfolders: () => Promise<void>;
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
  duplicateSheet: (relPath: string) => Promise<string | null>;
  createSheetAfter: (afterRelPath: string, name?: string) => Promise<string | null>;
  sequenceSheet: (
    relPath: string,
    target: 'first' | 'prev' | 'next' | 'last',
    freezeToManual?: boolean,
  ) => Promise<boolean>;
  batchUpdateStatus: (
    relPaths: string[],
    status: string | null,
  ) => Promise<{ applied: number; skipped: number }>;
  batchMoveSheets: (
    relPaths: string[],
    targetFolderRelPath: string,
  ) => Promise<{ moved: number; skipped: number }>;
  batchTrashSheets: (relPaths: string[]) => Promise<{ trashed: number; skipped: number }>;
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
const rootLifecycleHooks = new Map<string, RootLifecycleHook>();

export function registerGlueDeltaForwarder(
  fn: ((event: WorkspaceDeltaEvent) => Promise<void>) | null,
): void {
  glueDeltaForwarder = fn;
}

export function registerRootLifecycleHook(key: string, hook: RootLifecycleHook): () => void {
  rootLifecycleHooks.set(key, hook);
  return () => {
    rootLifecycleHooks.delete(key);
  };
}

export function parseScopedRelPath(
  raw: string,
): { rootId: string; innerRel: string } | null {
  if (!raw.startsWith('root::')) return null;
  const rest = raw.slice('root::'.length);
  const sep = rest.indexOf('::');
  if (sep <= 0) return null;
  const rootId = rest.slice(0, sep);
  const innerRel = rest.slice(sep + 2).replace(/^\/+/, '');
  return { rootId, innerRel };
}

export function isPathInRoot(
  relPath: string | null | undefined,
  rootId: string,
  mountedRoots: MountedWorkspaceSnapshot[] = [],
): boolean {
  if (relPath === null || relPath === undefined) return false;
  const parsed = parseScopedRelPath(relPath);
  if (parsed) {
    return parsed.rootId === rootId;
  }
  return mountedRoots.length === 1 && mountedRoots[0].root_id === rootId;
}

export function isPathWithinFolder(candidateRel: string, folderRelPath: string): boolean {
  if (candidateRel === folderRelPath) return true;
  if (folderRelPath === '') return true;
  if (folderRelPath.endsWith('::')) {
    return candidateRel.startsWith(folderRelPath);
  }
  return candidateRel.startsWith(`${folderRelPath}/`);
}

export function buildUnifiedSnapshot(
  roots: MountedWorkspaceSnapshot[],
  activeRootId: string | null,
): WorkspaceSnapshot | null {
  if (roots.length === 0) return null;
  if (roots.length === 1) {
    const only = roots[0];
    return {
      root_path: only.root_path,
      root_name: only.root_name,
      tree: only.tree,
      sheets: only.sheets,
    };
  }
  const active = roots.find((r) => r.root_id === activeRootId) ?? roots[0];
  return {
    root_path: active.root_path,
    root_name: active.root_name,
    tree: {
      rel_path: '__session__',
      name: active.root_name,
      children: roots.map((r) => r.tree),
      sheet_count: 0,
      total_sheet_count: roots.reduce((acc, r) => acc + r.tree.total_sheet_count, 0),
      loaded: true,
    },
    sheets: roots.flatMap((r) => r.sheets),
  };
}

function mergeSingleRootSnapshot(
  mountedRoots: MountedWorkspaceSnapshot[],
  incoming: WorkspaceSnapshot,
  activeRootId: string | null,
  hintRootId?: string | null,
): { mountedRoots: MountedWorkspaceSnapshot[]; snapshot: WorkspaceSnapshot } {
  if (mountedRoots.length === 0) {
    return { mountedRoots, snapshot: incoming };
  }
  const parsedId = parseScopedRelPath(incoming.tree.rel_path)?.rootId ?? null;
  const resolvedId = hintRootId ?? parsedId;
  const targetIdx = mountedRoots.findIndex((r) =>
    resolvedId ? r.root_id === resolvedId : r.root_path === incoming.root_path,
  );
  if (targetIdx < 0) {
    return { mountedRoots, snapshot: incoming };
  }
  const nextRoots = mountedRoots.map((r, idx) =>
    idx === targetIdx
      ? {
          ...r,
          root_path: incoming.root_path,
          root_name: incoming.root_name,
          tree: incoming.tree,
          sheets: incoming.sheets,
        }
      : r,
  );
  const unified = buildUnifiedSnapshot(nextRoots, activeRootId) ?? incoming;
  return { mountedRoots: nextRoots, snapshot: unified };
}

async function flushAllBeforeReplacingSession(
  mountedRoots: MountedWorkspaceSnapshot[],
): Promise<boolean> {
  const ed = useEditorStore.getState();
  if (ed.relPath && ed.isDirty && !ed.readOnly) {
    const ok = await ed.flushActiveSheet();
    if (!ok || useEditorStore.getState().isDirty) {
      toast.error(t('Could not save pending changes — folder remains active in session'), {
        duration: 5000,
      });
      return false;
    }
  }
  for (const root of mountedRoots) {
    for (const hook of rootLifecycleHooks.values()) {
      const ok = await hook.flushForRoot(root.root_id, mountedRoots);
      if (!ok) {
        toast.error(t('Could not save pending changes — folder remains active in session'), {
          duration: 5000,
        });
        return false;
      }
    }
  }
  return true;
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

export function findFolderNode(node: FolderNode, relPath: string): FolderNode | null {
  if (node.rel_path === relPath) return node;
  for (const child of node.children) {
    const found = findFolderNode(child, relPath);
    if (found) return found;
  }
  return null;
}

export function hasUnloadedDescendant(node: FolderNode): boolean {
  if (node.loaded === false) return true;
  return node.children.some(hasUnloadedDescendant);
}

export function getVisibleSheets(
  snapshot: WorkspaceSnapshot | null,
  selectedFolderRelPath: string | null,
  includeSubfolders = false,
): SheetSummary[] {
  if (!snapshot) return [];
  if (selectedFolderRelPath === null) {
    return snapshot.sheets;
  }
  if (!includeSubfolders) {
    return snapshot.sheets.filter((s) => s.folder_rel_path === selectedFolderRelPath);
  }
  if (selectedFolderRelPath === '') {
    return snapshot.sheets;
  }
  return snapshot.sheets.filter((s) =>
    isPathWithinFolder(s.folder_rel_path, selectedFolderRelPath),
  );
}

export function getOriginSubfolderLabel(
  sheetFolderRelPath: string,
  selectedFolderRelPath: string | null,
  mountedRoots: MountedWorkspaceSnapshot[] = [],
): string | null {
  const parsed = parseScopedRelPath(sheetFolderRelPath);
  if (parsed) {
    const rootName =
      mountedRoots.find((r) => r.root_id === parsed.rootId)?.root_name ?? parsed.rootId;
    if (selectedFolderRelPath === null) {
      if (mountedRoots.length > 1) {
        return parsed.innerRel ? `${rootName} / ${parsed.innerRel}` : rootName;
      }
      return parsed.innerRel || null;
    }
    if (sheetFolderRelPath === selectedFolderRelPath) return null;
    if (selectedFolderRelPath.endsWith('::') && isPathWithinFolder(sheetFolderRelPath, selectedFolderRelPath)) {
      return parsed.innerRel || null;
    }
    const selParsed = parseScopedRelPath(selectedFolderRelPath);
    if (selParsed && selParsed.rootId === parsed.rootId) {
      const prefix = `${selectedFolderRelPath}/`;
      if (sheetFolderRelPath.startsWith(prefix)) {
        return sheetFolderRelPath.slice(prefix.length);
      }
    }
    return parsed.innerRel ? `${rootName} / ${parsed.innerRel}` : rootName;
  }

  if (!sheetFolderRelPath) return null;
  if (selectedFolderRelPath === null) return sheetFolderRelPath;
  if (sheetFolderRelPath === selectedFolderRelPath) return null;
  if (selectedFolderRelPath === '') return sheetFolderRelPath;
  const prefix = `${selectedFolderRelPath}/`;
  if (sheetFolderRelPath.startsWith(prefix)) {
    return sheetFolderRelPath.slice(prefix.length);
  }
  return sheetFolderRelPath;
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
  includeSubfolders?: boolean;
  activeFilterId: string | null;
  filterResultSheets: SheetSummary[] | null;
  sortRulesByFolder: Record<string, SortRuleKind>;
  quickSearchQuery: string;
}): SheetSummary[] {
  const {
    snapshot,
    selectedFolderRelPath,
    includeSubfolders = false,
    activeFilterId,
    filterResultSheets,
    sortRulesByFolder,
    quickSearchQuery,
  } = params;

  const base =
    activeFilterId && filterResultSheets !== null
      ? filterResultSheets
      : getVisibleSheets(snapshot, selectedFolderRelPath, includeSubfolders);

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

function maybeRunOptInDailyBackup(rootPath: string): void {
  const appState = useAppStore.getState();
  if (appState.backupEnabledWorkspaces.includes(rootPath)) {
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
    return;
  }

  toast.info(t('Daily backup is off for this folder'), {
    id: `clio-backup-optin-${rootPath}`,
    duration: 7000,
    action: {
      label: t('Enable daily backup'),
      onClick: () => {
        void useAppStore
          .getState()
          .enableBackupForWorkspace(rootPath)
          .then(() => clioBridge.backupRunDaily())
          .catch(() => {});
      },
    },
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
  mountedRoots: [],
  activeRootId: null,
  selectedFolderRelPath: null,
  selectedSheetRelPath: null,
  selectedSheetPaths: [],
  activePreview: null,
  previewErrorCode: null,
  loadingWorkspace: false,
  loadingPreview: false,
  loadingFolderRelPath: null,
  includeSubfolders: false,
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

  pickAndMountFolder: async () => {
    const picked = await clioBridge.pickWorkspaceFolder();
    if (!picked) return false;
    return get().mountFolder(picked);
  },

  applySessionRoots: (session: SessionRootsPayload) => {
    const unified = buildUnifiedSnapshot(session.roots, session.active_root_id);
    set({
      mountedRoots: session.roots,
      activeRootId: session.active_root_id,
      snapshot: unified,
    });
    return unified;
  },

  openWorkspace: async (rootPath: string) => {
    const prevRoots = get().mountedRoots;
    if (prevRoots.length > 0) {
      const flushed = await flushAllBeforeReplacingSession(prevRoots);
      if (!flushed) return;
    }

    set({ loadingWorkspace: true });
    try {
      const res = await clioBridge.openWorkspace(rootPath);
      if (res.status === 'error') {
        toast.error(t(res.error.user_key), { duration: 4000 });
        set({ loadingWorkspace: false });
        return;
      }
      const snapshot = res.data;
      const rootId = parseScopedRelPath(snapshot.tree.rel_path)?.rootId ?? 'solo';
      const soloEntry: MountedWorkspaceSnapshot = {
        root_id: rootId,
        root_path: snapshot.root_path,
        root_name: snapshot.root_name,
        tree: snapshot.tree,
        sheets: snapshot.sheets,
      };
      set({
        snapshot,
        mountedRoots: [soloEntry],
        activeRootId: rootId,
        selectedFolderRelPath: null,
        selectedSheetRelPath: null,
        selectedSheetPaths: [],
        activePreview: null,
        previewErrorCode: null,
        loadingWorkspace: false,
        loadingFolderRelPath: null,
        includeSubfolders: false,
        activeFilterId: null,
        filterResultSheets: null,
        quickSearchQuery: '',
      });
      await ensureDeltaSubscription(get().applyDelta);
      await hydrateWorkspaceAuxState(set);
      useAppStore.getState().recordRecentWorkspace(snapshot.root_path);
      maybeRunOptInDailyBackup(snapshot.root_path);
      if (snapshot.sheets.length > 0) {
        await get().selectSheet(snapshot.sheets[0].rel_path);
      }
    } catch {
      toast.error(t('Something unexpected occurred — your session remains active'));
      set({ loadingWorkspace: false });
    }
  },

  mountFolder: async (rootPath: string) => {
    set({ loadingWorkspace: true });
    try {
      const res = await clioBridge.mountFolder(rootPath);
      if (res.status === 'error') {
        set({ loadingWorkspace: false });
        if (res.error.code === 'IO_NOT_FOUND' || res.error.code === 'FS_NOT_FOUND') {
          toast.error(t(res.error.user_key), {
            duration: 6000,
            action: {
              label: t('Remove from history'),
              onClick: () => {
                void useAppStore.getState().removeRecentWorkspace(rootPath);
              },
            },
          });
        } else {
          toast.error(t(res.error.user_key) || res.error.message, { duration: 4000 });
        }
        return false;
      }

      const payload = res.data;
      const unified = get().applySessionRoots(payload.session);
      set({ loadingWorkspace: false });

      if (payload.status === 'already_mounted') {
        toast.info(
          `${t('Folder already mounted in this session')}${payload.conflict_root_name ? `: ${payload.conflict_root_name}` : ''}`,
          { duration: 3000 },
        );
        return true;
      }

      if (payload.status === 'overlaps_existing') {
        toast.info(
          `${t('Overlaps with a folder already mounted in this session')}${payload.conflict_root_name ? `: ${payload.conflict_root_name}` : ''}`,
          { duration: 4000 },
        );
        return false;
      }

      await ensureDeltaSubscription(get().applyDelta);
      await hydrateWorkspaceAuxState(set);

      const mountedRoot = payload.session.roots.find((r) => r.root_id === payload.root_id);
      const displayPath = mountedRoot?.root_path ?? rootPath;
      useAppStore.getState().recordRecentWorkspace(displayPath);
      maybeRunOptInDailyBackup(displayPath);

      if (!get().selectedSheetRelPath && unified && unified.sheets.length > 0) {
        await get().selectSheet(unified.sheets[0].rel_path);
      }
      return true;
    } catch {
      toast.error(t('Something unexpected occurred — your session remains active'));
      set({ loadingWorkspace: false });
      return false;
    }
  },

  unmountFolder: async (rootId: string) => {
    const prevRoots = get().mountedRoots;
    const ed = useEditorStore.getState();

    // 1. Flush active primary editor if it belongs to this root
    if (ed.relPath && isPathInRoot(ed.relPath, rootId, prevRoots) && ed.isDirty && !ed.readOnly) {
      const saved = await ed.flushActiveSheet();
      if (!saved || useEditorStore.getState().isDirty) {
        toast.error(t('Could not save pending changes — folder remains active in session'), {
          duration: 5000,
        });
        return false;
      }
    }

    // 2. Flush secondary split view and Glue buffers belonging to this root
    for (const hook of rootLifecycleHooks.values()) {
      const ok = await hook.flushForRoot(rootId, prevRoots);
      if (!ok) {
        toast.error(t('Could not save pending changes — folder remains active in session'), {
          duration: 5000,
        });
        return false;
      }
    }

    try {
      const res = await clioBridge.unmountFolder(rootId);
      if (res.status === 'error') {
        toast.error(t(res.error.user_key) || res.error.message, { duration: 4000 });
        return false;
      }

      for (const hook of rootLifecycleHooks.values()) {
        hook.cleanupForRoot(rootId, prevRoots);
      }

      const activeSheetPath = get().selectedSheetRelPath;
      const activeFolderPath = get().selectedFolderRelPath;
      const sheetRemoved = isPathInRoot(activeSheetPath, rootId, prevRoots);
      const folderRemoved = isPathInRoot(activeFolderPath, rootId, prevRoots);

      if (isPathInRoot(useEditorStore.getState().relPath, rootId, prevRoots)) {
        useEditorStore.getState().reset();
      }

      const unified = get().applySessionRoots(res.data);
      set({
        selectedFolderRelPath: folderRemoved ? null : activeFolderPath,
        selectedSheetPaths: get().selectedSheetPaths.filter(
          (p) => !isPathInRoot(p, rootId, prevRoots),
        ),
        selectedSheetRelPath: sheetRemoved ? null : activeSheetPath,
        activePreview: sheetRemoved ? null : get().activePreview,
        previewErrorCode: sheetRemoved ? null : get().previewErrorCode,
      });

      if (res.data.roots.length > 0) {
        await hydrateWorkspaceAuxState(set);
      }
      if (sheetRemoved && unified && unified.sheets.length > 0) {
        await get().selectSheet(unified.sheets[0].rel_path);
      }
      return true;
    } catch {
      toast.error(t('Something unexpected occurred — your session remains active'));
      return false;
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
          mountedRoots: [],
          activeRootId: null,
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
      const rootId = parseScopedRelPath(snapshot.tree.rel_path)?.rootId ?? 'solo';
      const soloEntry: MountedWorkspaceSnapshot = {
        root_id: rootId,
        root_path: snapshot.root_path,
        root_name: snapshot.root_name,
        tree: snapshot.tree,
        sheets: snapshot.sheets,
      };
      set({
        snapshot,
        mountedRoots: [soloEntry],
        activeRootId: rootId,
        selectedFolderRelPath: null,
        selectedSheetRelPath: null,
        selectedSheetPaths: [],
        activePreview: null,
        previewErrorCode: null,
        loadingWorkspace: false,
        loadingFolderRelPath: null,
        includeSubfolders: false,
        activeFilterId: null,
        filterResultSheets: null,
        quickSearchQuery: '',
      });
      await ensureDeltaSubscription(get().applyDelta);
      await hydrateWorkspaceAuxState(set);
      useAppStore.getState().recordRecentWorkspace(snapshot.root_path);
      maybeRunOptInDailyBackup(snapshot.root_path);
      if (snapshot.sheets.length > 0) {
        await get().selectSheet(snapshot.sheets[0].rel_path);
      }
    } catch {
      set({ snapshot: null, mountedRoots: [], activeRootId: null, loadingWorkspace: false });
    }
  },

  loadFolder: async (folderRelPath: string, recursive = false) => {
    set({ loadingFolderRelPath: folderRelPath });
    try {
      const res = await clioBridge.loadFolder(folderRelPath, recursive);
      if (res.status === 'ok') {
        const merged = mergeSingleRootSnapshot(
          get().mountedRoots,
          res.data,
          get().activeRootId,
          parseScopedRelPath(folderRelPath)?.rootId,
        );
        set({
          mountedRoots: merged.mountedRoots,
          snapshot: merged.snapshot,
          loadingFolderRelPath: null,
        });
      } else {
        toast.error(t(res.error.user_key) || res.error.message, { duration: 4000 });
        set({ loadingFolderRelPath: null });
      }
    } catch {
      set({ loadingFolderRelPath: null });
    }
  },

  selectFolder: (folderRelPath: string | null) => {
    const parsed = folderRelPath ? parseScopedRelPath(folderRelPath) : null;
    set((state) => ({
      selectedFolderRelPath: folderRelPath,
      activeRootId: parsed ? parsed.rootId : state.activeRootId,
      includeSubfolders: false,
      activeFilterId: null,
      filterResultSheets: null,
      selectedSheetPaths: [],
    }));
    if (folderRelPath !== null) {
      const snap = get().snapshot;
      const node = snap ? findFolderNode(snap.tree, folderRelPath) : null;
      if (node && node.loaded === false) {
        void get().loadFolder(folderRelPath, false);
      }
    }
  },

  toggleIncludeSubfolders: async () => {
    const next = !get().includeSubfolders;
    set({ includeSubfolders: next });
    if (next) {
      const snap = get().snapshot;
      const folderRel = get().selectedFolderRelPath;
      if (snap) {
        if (folderRel === null) {
          const roots = get().mountedRoots;
          if (roots.length > 0) {
            for (const root of roots) {
              if (hasUnloadedDescendant(root.tree)) {
                await get().loadFolder(root.tree.rel_path, true);
              }
            }
            return;
          }
          if (hasUnloadedDescendant(snap.tree)) {
            await get().loadFolder('', true);
          }
        } else {
          const node = findFolderNode(snap.tree, folderRel);
          if (node && hasUnloadedDescendant(node)) {
            await get().loadFolder(folderRel, true);
          }
        }
      }
    }
  },

  selectSheet: async (sheetRelPath: string) => {
    const parsed = parseScopedRelPath(sheetRelPath);
    set((state) => ({
      selectedSheetRelPath: sheetRelPath,
      selectedSheetPaths: [sheetRelPath],
      activeRootId: parsed ? parsed.rootId : state.activeRootId,
      loadingPreview: true,
      previewErrorCode: null,
    }));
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
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data,
      get().activeRootId,
      parseScopedRelPath(folderRelPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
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
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data.snapshot,
      get().activeRootId,
      parseScopedRelPath(sourceRelPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });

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
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data,
      get().activeRootId,
      parseScopedRelPath(parentRelPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
    return true;
  },

  createSheet: async (parentRelPath: string, name: string) => {
    const res = await clioBridge.createSheet(parentRelPath, name);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data.snapshot,
      get().activeRootId,
      parseScopedRelPath(parentRelPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
    await get().selectSheet(res.data.created_rel_path);
    return true;
  },

  duplicateSheet: async (relPath: string) => {
    const ed = useEditorStore.getState();
    if (ed.relPath === relPath && ed.isDirty && !ed.readOnly) {
      await ed.flushActiveSheet();
    }
    const res = await clioBridge.duplicateSheet(relPath);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return null;
    }
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data.snapshot,
      get().activeRootId,
      parseScopedRelPath(relPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
    return res.data.created_rel_path;
  },

  createSheetAfter: async (afterRelPath: string, name?: string) => {
    const snap = get().snapshot;
    const summary = snap?.sheets.find((s) => s.rel_path === afterRelPath);
    const parentRelPath = summary?.folder_rel_path ?? '';
    const afterFileName = summary?.file_name ?? (afterRelPath.split('/').pop() || afterRelPath);
    const res = await clioBridge.createSheetAfter(
      parentRelPath,
      afterFileName,
      name?.trim() || t('Untitled Sheet'),
    );
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return null;
    }
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data.snapshot,
      get().activeRootId,
      parseScopedRelPath(afterRelPath)?.rootId,
    );
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
    return res.data.created_rel_path;
  },

  sequenceSheet: async (
    relPath: string,
    target: 'first' | 'prev' | 'next' | 'last',
    freezeToManual = false,
  ) => {
    const snap = get().snapshot;
    if (!snap) return false;
    const sheet = snap.sheets.find((s) => s.rel_path === relPath);
    if (!sheet) return false;
    const folderRelPath = sheet.folder_rel_path;
    const currentRule = get().sortRulesByFolder[folderRelPath] ?? 'manual';
    if (currentRule !== 'manual' && !freezeToManual) {
      return false;
    }

    const ordered = getOrderedFilteredSheets({
      snapshot: snap,
      selectedFolderRelPath: folderRelPath,
      includeSubfolders: false,
      activeFilterId: null,
      filterResultSheets: null,
      sortRulesByFolder: get().sortRulesByFolder,
      quickSearchQuery: '',
    });
    const idx = ordered.findIndex((s) => s.rel_path === relPath);
    if (idx < 0 || ordered.length < 2) return false;

    let nextIdx = idx;
    if (target === 'first') nextIdx = 0;
    else if (target === 'last') nextIdx = ordered.length - 1;
    else if (target === 'prev') nextIdx = Math.max(0, idx - 1);
    else if (target === 'next') nextIdx = Math.min(ordered.length - 1, idx + 1);
    if (nextIdx === idx) return true;

    const copy = [...ordered];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    const reorderedNames = copy.map((s) => s.file_name);

    const folderNode = findFolderNode(snap.tree, folderRelPath);
    const childFolders = folderNode ? folderNode.children.map((c) => c.name) : [];

    if (currentRule !== 'manual' && freezeToManual) {
      await get().setFolderSortRule(folderRelPath, 'manual');
    }
    return get().reorderFolderEntries(folderRelPath, [...childFolders, ...reorderedNames]);
  },

  batchUpdateStatus: async (relPaths: string[], status: string | null) => {
    const snap = get().snapshot;
    if (!snap || relPaths.length === 0) return { applied: 0, skipped: 0 };
    let applied = 0;
    let skipped = 0;
    for (const rel of relPaths) {
      const sheet = snap.sheets.find((s) => s.rel_path === rel);
      if (!sheet || sheet.frontmatter_malformed || sheet.is_cloud_placeholder) {
        skipped += 1;
        continue;
      }
      const res = await clioBridge.updateSheetMeta(rel, {
        status,
        clear_status: status === null,
      });
      if (res.status === 'ok') {
        applied += 1;
        const merged = mergeSingleRootSnapshot(
          get().mountedRoots,
          res.data.snapshot,
          get().activeRootId,
          parseScopedRelPath(rel)?.rootId,
        );
        set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
      } else {
        skipped += 1;
      }
    }
    if (skipped > 0) {
      toast.info(`${applied} ${t('updated')}, ${skipped} ${t('skipped (protected)')}`, {
        duration: 4000,
      });
    } else if (applied > 0) {
      toast.success(`${applied} ${t('sheets updated')}`, { duration: 2500 });
    }
    return { applied, skipped };
  },

  batchMoveSheets: async (relPaths: string[], targetFolderRelPath: string) => {
    const snap = get().snapshot;
    if (!snap || relPaths.length === 0) return { moved: 0, skipped: 0 };
    const dstParsed = parseScopedRelPath(targetFolderRelPath);
    let moved = 0;
    let skipped = 0;
    for (const rel of relPaths) {
      const sheet = snap.sheets.find((s) => s.rel_path === rel);
      const srcParsed = parseScopedRelPath(rel);
      if (
        !sheet ||
        sheet.is_cloud_placeholder ||
        sheet.folder_rel_path === targetFolderRelPath ||
        (srcParsed && dstParsed && srcParsed.rootId !== dstParsed.rootId)
      ) {
        skipped += 1;
        continue;
      }
      const ok = await get().moveSheetToFolder(rel, targetFolderRelPath);
      if (ok) moved += 1;
      else skipped += 1;
    }
    if (skipped > 0) {
      toast.info(`${moved} ${t('moved')}, ${skipped} ${t('skipped (protected)')}`, {
        duration: 4000,
      });
    }
    return { moved, skipped };
  },

  batchTrashSheets: async (relPaths: string[]) => {
    let trashed = 0;
    let skipped = 0;
    for (const rel of relPaths) {
      const ok = await get().trashItem(rel);
      if (ok) trashed += 1;
      else skipped += 1;
    }
    return { trashed, skipped };
  },

  renameItem: async (relPath: string, newName: string) => {
    const res = await clioBridge.renameItem(relPath, newName);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    const { selectedSheetRelPath, selectedFolderRelPath } = get();
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data.snapshot,
      get().activeRootId,
      parseScopedRelPath(relPath)?.rootId,
    );
    set({
      mountedRoots: merged.mountedRoots,
      snapshot: merged.snapshot,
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
      selectedSheetRelPath !== null && isPathWithinFolder(selectedSheetRelPath, relPath);
    const folderRemoved =
      selectedFolderRelPath !== null && isPathWithinFolder(selectedFolderRelPath, relPath);

    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      res.data,
      get().activeRootId,
      parseScopedRelPath(relPath)?.rootId,
    );
    set({
      mountedRoots: merged.mountedRoots,
      snapshot: merged.snapshot,
      selectedFolderRelPath: folderRemoved ? null : selectedFolderRelPath,
      selectedSheetRelPath: sheetRemoved ? null : selectedSheetRelPath,
      selectedSheetPaths: get().selectedSheetPaths.filter((p) => !isPathWithinFolder(p, relPath)),
      activePreview: sheetRemoved ? null : get().activePreview,
      previewErrorCode: sheetRemoved ? null : get().previewErrorCode,
    });
    return true;
  },

  applySnapshot: (snapshot: WorkspaceSnapshot) => {
    const merged = mergeSingleRootSnapshot(get().mountedRoots, snapshot, get().activeRootId);
    set({ mountedRoots: merged.mountedRoots, snapshot: merged.snapshot });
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
    await get().mountFolder(res.data.target_path);
    return true;
  },

  importManuscriptFilesInteractive: async () => {
    const files = await clioBridge.pickManuscriptFiles();
    if (!files || files.length === 0) return false;
    const targetFolder = get().selectedFolderRelPath ?? get().mountedRoots[0]?.tree.rel_path ?? '';
    const res = await clioBridge.importManuscriptFiles(files, targetFolder);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key) || res.error.message, { duration: 5000 });
      return false;
    }
    toast.success(`${t('Imported sheets')}: ${res.data.created_sheets.length}`, { duration: 4000 });
    const folderToReload = targetFolder || '';
    await get().loadFolder(folderToReload, false);
    return true;
  },

  applyDelta: async (event: WorkspaceDeltaEvent) => {
    const merged = mergeSingleRootSnapshot(
      get().mountedRoots,
      event.snapshot,
      get().activeRootId,
      event.root_id ?? undefined,
    );
    const unified = merged.snapshot;
    const currentSelected = get().selectedSheetRelPath;
    const stillExists = currentSelected
      ? unified.sheets.some((s) => s.rel_path === currentSelected)
      : false;

    set({
      mountedRoots: merged.mountedRoots,
      snapshot: unified,
      selectedSheetRelPath: stillExists ? currentSelected : null,
      activePreview: stillExists ? get().activePreview : null,
      previewErrorCode: stillExists ? get().previewErrorCode : null,
    });

    if (get().activeFilterId) {
      await get().selectSmartFilter(get().activeFilterId);
    }

    if (glueDeltaForwarder) {
      await glueDeltaForwarder({ ...event, snapshot: unified });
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
      mountedRoots: [],
      activeRootId: null,
      selectedFolderRelPath: null,
      selectedSheetRelPath: null,
      selectedSheetPaths: [],
      activePreview: null,
      previewErrorCode: null,
      loadingWorkspace: false,
      loadingPreview: false,
      loadingFolderRelPath: null,
      includeSubfolders: false,
      sortRulesByFolder: {},
      savedFilters: [],
      activeFilterId: null,
      filterResultSheets: null,
      quickSearchQuery: '',
    });
  },
}));
