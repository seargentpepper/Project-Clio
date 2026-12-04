import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type AppError,
  type SheetDocument,
  type WorkspaceDeltaEvent,
} from '../bridge/clioBridge';
import { t } from '../i18n';
import { AUTOSAVE_DEBOUNCE_MS, countWordsFast, type SaveStatus, useEditorStore } from './editorStore';
import {
  isPathInRoot,
  registerGlueDeltaForwarder,
  registerRootLifecycleHook,
  useWorkspaceStore,
} from './workspaceStore';

export const GLUE_INITIAL_BATCH = 12;
export const GLUE_BATCH_STEP = 12;

export interface GlueSheetItem {
  relPath: string;
  document: SheetDocument | null;
  error: AppError | null;
  bodyMarkdown: string;
  diskHash: string;
  isDirty: boolean;
  saveStatus: SaveStatus;
  liveWordCount: number;
  externalReloadSeq: number;
  docVersion: number;
}

export interface GlueState {
  active: boolean;
  loading: boolean;
  title: string;
  orderedPaths: string[];
  itemsByPath: Record<string, GlueSheetItem>;
  visibleCount: number;
  focusedRelPath: string | null;
  openGlue: (paths: string[], title: string) => Promise<void>;
  exitGlue: () => Promise<void>;
  loadMore: () => void;
  setFocusedRelPath: (relPath: string | null) => void;
  updateDraft: (relPath: string, bodyMarkdown: string) => void;
  flushSheet: (relPath: string) => Promise<boolean>;
  flushAllDirty: () => Promise<boolean>;
  retrySheet: (relPath: string) => Promise<void>;
  handleExternalDelta: (event: WorkspaceDeltaEvent) => Promise<void>;
  splitSheet: (
    relPath: string,
    markdownBefore: string,
    markdownAfter: string,
  ) => Promise<string | null>;
  hasDirtySheets: () => boolean;
  totalWordCount: () => number;
  reset: () => void;
}

const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inFlightSaves = new Map<string, Promise<boolean>>();
let openSeq = 0;

function clearAllTimers(): void {
  for (const timer of debounceTimers.values()) {
    clearTimeout(timer);
  }
  debounceTimers.clear();
}

function clearTimerFor(relPath: string): void {
  const timer = debounceTimers.get(relPath);
  if (timer) {
    clearTimeout(timer);
    debounceTimers.delete(relPath);
  }
}

export const useGlueStore = create<GlueState>((set, get) => ({
  active: false,
  loading: false,
  title: '',
  orderedPaths: [],
  itemsByPath: {},
  visibleCount: GLUE_INITIAL_BATCH,
  focusedRelPath: null,

  openGlue: async (paths: string[], title: string) => {
    const uniquePaths = Array.from(new Set(paths)).filter(Boolean);
    if (uniquePaths.length === 0) return;

    // Flush any pending single-editor or previous glue edits before switching
    await useEditorStore.getState().flushActiveSheet();
    if (get().active) {
      await get().flushAllDirty();
    }
    clearAllTimers();

    const seq = ++openSeq;
    set({
      active: true,
      loading: true,
      title,
      orderedPaths: uniquePaths,
      itemsByPath: {},
      visibleCount: Math.min(GLUE_INITIAL_BATCH, uniquePaths.length),
      focusedRelPath: uniquePaths[0] ?? null,
    });

    registerGlueDeltaForwarder(async (ev) => {
      await get().handleExternalDelta(ev);
    });

    try {
      const res = await clioBridge.readSheetsBatch(uniquePaths);
      if (seq !== openSeq) return;
      if (res.status === 'error') {
        toast.error(t(res.error.user_key), { duration: 4000 });
        set({ loading: false });
        return;
      }

      const itemsByPath: Record<string, GlueSheetItem> = {};
      for (const entry of res.data) {
        const body = entry.document?.body_markdown ?? '';
        itemsByPath[entry.rel_path] = {
          relPath: entry.rel_path,
          document: entry.document,
          error: entry.error,
          bodyMarkdown: body,
          diskHash: entry.document?.disk_hash ?? '',
          isDirty: false,
          saveStatus: entry.document ? 'saved' : 'error',
          liveWordCount: countWordsFast(body),
          externalReloadSeq: 0,
          docVersion: 1,
        };
      }

      set({
        itemsByPath,
        loading: false,
      });
    } catch {
      if (seq !== openSeq) return;
      toast.error(t('Something unexpected occurred — your session remains active'));
      set({ loading: false });
    }
  },

  exitGlue: async () => {
    await get().flushAllDirty();
    clearAllTimers();
    registerGlueDeltaForwarder(null);
    set({
      active: false,
      loading: false,
      title: '',
      orderedPaths: [],
      itemsByPath: {},
      visibleCount: GLUE_INITIAL_BATCH,
      focusedRelPath: null,
    });
  },

  loadMore: () => {
    const { visibleCount, orderedPaths } = get();
    if (visibleCount >= orderedPaths.length) return;
    set({ visibleCount: Math.min(orderedPaths.length, visibleCount + GLUE_BATCH_STEP) });
  },

  setFocusedRelPath: (relPath: string | null) => {
    set({ focusedRelPath: relPath });
  },

  updateDraft: (relPath: string, bodyMarkdown: string) => {
    const item = get().itemsByPath[relPath];
    if (!item || !item.document || item.document.read_only) return;
    if (bodyMarkdown === item.bodyMarkdown && !item.isDirty) return;

    set((state) => ({
      itemsByPath: {
        ...state.itemsByPath,
        [relPath]: {
          ...item,
          bodyMarkdown,
          isDirty: true,
          liveWordCount: countWordsFast(bodyMarkdown),
          saveStatus: item.saveStatus === 'error' ? 'error' : 'idle',
        },
      },
    }));

    clearTimerFor(relPath);
    const timer = setTimeout(() => {
      debounceTimers.delete(relPath);
      void get().flushSheet(relPath);
    }, AUTOSAVE_DEBOUNCE_MS);
    debounceTimers.set(relPath, timer);
  },

  flushSheet: async (relPath: string) => {
    clearTimerFor(relPath);
    const prevFlight = inFlightSaves.get(relPath);
    if (prevFlight) {
      await prevFlight;
    }

    const item = get().itemsByPath[relPath];
    if (!item || !item.isDirty || !item.document || item.document.read_only) {
      return true;
    }

    const bodyToSave = item.bodyMarkdown;
    const expectedHash = item.diskHash;

    set((state) => {
      const cur = state.itemsByPath[relPath];
      if (!cur) return state;
      return {
        itemsByPath: {
          ...state.itemsByPath,
          [relPath]: { ...cur, saveStatus: 'saving' },
        },
      };
    });

    const task = (async (): Promise<boolean> => {
      try {
        const res = await clioBridge.saveSheet(relPath, bodyToSave, expectedHash);
        const latest = get().itemsByPath[relPath];
        if (res.status === 'error') {
          if (latest) {
            set((state) => ({
              itemsByPath: {
                ...state.itemsByPath,
                [relPath]: { ...latest, saveStatus: 'error', isDirty: true },
              },
            }));
          }
          toast.error(t(res.error.user_key), {
            id: `clio-glue-save-error-${relPath}`,
            duration: 4500,
          });
          return false;
        }

        const saved = res.data;
        useWorkspaceStore.getState().applySnapshot(saved.snapshot);

        const refreshed = get().itemsByPath[relPath];
        if (refreshed) {
          const editedDuringSave = refreshed.bodyMarkdown !== bodyToSave;
          set((state) => ({
            itemsByPath: {
              ...state.itemsByPath,
              [relPath]: {
                ...refreshed,
                document: refreshed.document
                  ? {
                      ...refreshed.document,
                      summary: saved.summary,
                      disk_hash: saved.new_hash,
                    }
                  : null,
                diskHash: saved.new_hash,
                isDirty: editedDuringSave,
                saveStatus: editedDuringSave ? 'idle' : 'saved',
                liveWordCount: editedDuringSave
                  ? countWordsFast(refreshed.bodyMarkdown)
                  : saved.summary.word_count,
              },
            },
          }));
        }
        return true;
      } catch {
        const latest = get().itemsByPath[relPath];
        if (latest) {
          set((state) => ({
            itemsByPath: {
              ...state.itemsByPath,
              [relPath]: { ...latest, saveStatus: 'error', isDirty: true },
            },
          }));
        }
        return false;
      }
    })();

    inFlightSaves.set(relPath, task);
    const ok = await task;
    if (inFlightSaves.get(relPath) === task) {
      inFlightSaves.delete(relPath);
    }
    return ok;
  },

  flushAllDirty: async () => {
    const dirtyPaths = get()
      .orderedPaths.filter((p) => {
        const item = get().itemsByPath[p];
        return Boolean(item && item.isDirty && item.document && !item.document.read_only);
      });
    if (dirtyPaths.length === 0) return true;
    const results = await Promise.all(dirtyPaths.map((p) => get().flushSheet(p)));
    return results.every(Boolean);
  },

  retrySheet: async (relPath: string) => {
    const res = await clioBridge.readSheet(relPath);
    const cur = get().itemsByPath[relPath];
    if (!cur) return;

    if (res.status === 'error') {
      set((state) => ({
        itemsByPath: {
          ...state.itemsByPath,
          [relPath]: {
            ...cur,
            document: null,
            error: res.error,
            saveStatus: 'error',
          },
        },
      }));
      return;
    }

    const doc = res.data;
    set((state) => ({
      itemsByPath: {
        ...state.itemsByPath,
        [relPath]: {
          ...cur,
          document: doc,
          error: null,
          bodyMarkdown: doc.body_markdown,
          diskHash: doc.disk_hash,
          isDirty: false,
          saveStatus: 'saved',
          liveWordCount: countWordsFast(doc.body_markdown),
          docVersion: cur.docVersion + 1,
        },
      },
    }));
  },

  handleExternalDelta: async (event: WorkspaceDeltaEvent) => {
    if (!get().active) return;
    const snapshotPaths = new Set(event.snapshot.sheets.map((s) => s.rel_path));

    for (const relPath of get().orderedPaths) {
      const item = get().itemsByPath[relPath];
      if (!item) continue;

      if (!snapshotPaths.has(relPath)) {
        if (item.isDirty) {
          // Retain local unsaved content in memory so nothing is lost
          set((state) => ({
            itemsByPath: {
              ...state.itemsByPath,
              [relPath]: { ...item, saveStatus: 'error' },
            },
          }));
        }
        continue;
      }

      if (!event.changed_paths.includes(relPath)) continue;

      if (item.isDirty && item.document && !item.document.read_only) {
        // Trigger non-destructive conflict rescue on this sheet only
        await get().flushSheet(relPath);
        continue;
      }

      // Clean sheet: reload silently from disk
      const res = await clioBridge.readSheet(relPath);
      if (res.status === 'ok') {
        const latest = get().itemsByPath[relPath];
        if (!latest || latest.isDirty) continue;
        const doc = res.data;
        if (doc.disk_hash === latest.diskHash) continue;
        set((state) => ({
          itemsByPath: {
            ...state.itemsByPath,
            [relPath]: {
              ...latest,
              document: doc,
              error: null,
              bodyMarkdown: doc.body_markdown,
              diskHash: doc.disk_hash,
              isDirty: false,
              saveStatus: 'saved',
              liveWordCount: countWordsFast(doc.body_markdown),
              externalReloadSeq: latest.externalReloadSeq + 1,
              docVersion: latest.docVersion + 1,
            },
          },
        }));
      }
    }
  },

  splitSheet: async (relPath: string, markdownBefore: string, markdownAfter: string) => {
    const item = get().itemsByPath[relPath];
    if (!item || !item.document || item.document.read_only) {
      toast.warning(t('Cannot split a read-only sheet'), { duration: 3500 });
      return null;
    }
    if (!markdownBefore.trim() || !markdownAfter.trim()) {
      toast.warning(t('Place cursor between non-empty text to split sheet'), { duration: 3500 });
      return null;
    }

    clearTimerFor(relPath);
    const res = await clioBridge.splitSheetAtOffset(
      relPath,
      markdownBefore,
      markdownAfter,
      item.diskHash,
    );
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return null;
    }

    const { snapshot, original_save, new_sheet_document } = res.data;
    useWorkspaceStore.getState().applySnapshot(snapshot);

    const newRel = new_sheet_document.summary.rel_path;
    const prevOrdered = get().orderedPaths;
    const idx = prevOrdered.indexOf(relPath);
    const nextOrdered = [...prevOrdered];
    if (idx >= 0) {
      nextOrdered.splice(idx + 1, 0, newRel);
    } else {
      nextOrdered.push(newRel);
    }

    set((state) => ({
      orderedPaths: nextOrdered,
      visibleCount: Math.max(state.visibleCount, idx + 2),
      focusedRelPath: newRel,
      itemsByPath: {
        ...state.itemsByPath,
        [relPath]: {
          ...item,
          document: item.document
            ? {
                ...item.document,
                summary: original_save.summary,
                body_markdown: markdownBefore,
                disk_hash: original_save.new_hash,
              }
            : null,
          bodyMarkdown: markdownBefore,
          diskHash: original_save.new_hash,
          isDirty: false,
          saveStatus: 'saved',
          liveWordCount: original_save.summary.word_count,
          docVersion: item.docVersion + 1,
        },
        [newRel]: {
          relPath: newRel,
          document: new_sheet_document,
          error: null,
          bodyMarkdown: new_sheet_document.body_markdown,
          diskHash: new_sheet_document.disk_hash,
          isDirty: false,
          saveStatus: 'saved',
          liveWordCount: countWordsFast(new_sheet_document.body_markdown),
          externalReloadSeq: 0,
          docVersion: 1,
        },
      },
    }));

    return newRel;
  },

  hasDirtySheets: () => {
    const state = get();
    return state.active && Object.values(state.itemsByPath).some((i) => i.isDirty);
  },

  totalWordCount: () => {
    const state = get();
    return state.orderedPaths.reduce((acc, p) => acc + (state.itemsByPath[p]?.liveWordCount ?? 0), 0);
  },

  reset: () => {
    clearAllTimers();
    registerGlueDeltaForwarder(null);
    set({
      active: false,
      loading: false,
      title: '',
      orderedPaths: [],
      itemsByPath: {},
      visibleCount: GLUE_INITIAL_BATCH,
      focusedRelPath: null,
    });
  },
}));

registerRootLifecycleHook('glue', {
  flushForRoot: async (rootId, mountedRoots) => {
    const state = useGlueStore.getState();
    if (!state.active) return true;
    for (const relPath of state.orderedPaths) {
      const item = state.itemsByPath[relPath];
      if (
        item &&
        item.isDirty &&
        !item.document?.read_only &&
        isPathInRoot(relPath, rootId, mountedRoots)
      ) {
        const ok = await state.flushSheet(relPath);
        if (!ok || useGlueStore.getState().itemsByPath[relPath]?.isDirty) {
          return false;
        }
      }
    }
    return true;
  },
  cleanupForRoot: (rootId, mountedRoots) => {
    const state = useGlueStore.getState();
    if (!state.active) return;
    const remaining = state.orderedPaths.filter((p) => !isPathInRoot(p, rootId, mountedRoots));
    if (remaining.length === state.orderedPaths.length) return;
    if (remaining.length === 0) {
      state.reset();
      return;
    }
    const nextItems = { ...state.itemsByPath };
    for (const p of state.orderedPaths) {
      if (isPathInRoot(p, rootId, mountedRoots)) {
        clearTimerFor(p);
        delete nextItems[p];
      }
    }
    useGlueStore.setState({
      orderedPaths: remaining,
      itemsByPath: nextItems,
      focusedRelPath:
        state.focusedRelPath && isPathInRoot(state.focusedRelPath, rootId, mountedRoots)
          ? remaining[0] ?? null
          : state.focusedRelPath,
    });
  },
});
