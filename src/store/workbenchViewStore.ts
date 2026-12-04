import { toast } from 'sonner';
import { create } from 'zustand';
import { clioBridge, type SheetSummary } from '../bridge/clioBridge';
import { t } from '../i18n';
import { AUTOSAVE_DEBOUNCE_MS, countWordsFast, type SaveStatus, useEditorStore } from './editorStore';
import { isPathInRoot, registerRootLifecycleHook, useWorkspaceStore } from './workspaceStore';

export type SplitOrientation = 'vertical' | 'horizontal';

export interface WorkbenchViewState {
  corkboardOpen: boolean;
  splitViewOpen: boolean;
  splitOrientation: SplitOrientation;
  secondaryRelPath: string | null;
  secondarySummary: SheetSummary | null;
  secondaryBody: string;
  secondaryDiskHash: string;
  secondaryReadOnly: boolean;
  secondaryIsDirty: boolean;
  secondarySaveStatus: SaveStatus;
  secondaryWordCount: number;
  secondaryDocVersion: number;
  setCorkboardOpen: (open: boolean) => void;
  toggleCorkboard: () => void;
  toggleSplitView: () => Promise<void>;
  closeSplitView: () => Promise<void>;
  setSplitOrientation: (orientation: SplitOrientation) => void;
  openSecondarySheet: (relPath: string) => Promise<void>;
  openSheetInSplitView: (relPath: string) => Promise<void>;
  updateSecondaryDraft: (body: string) => void;
  flushSecondarySheet: () => Promise<boolean>;
  reset: () => void;
}

let secondaryTimer: ReturnType<typeof setTimeout> | null = null;

function clearSecondaryTimer(): void {
  if (secondaryTimer) {
    clearTimeout(secondaryTimer);
    secondaryTimer = null;
  }
}

export const useWorkbenchViewStore = create<WorkbenchViewState>((set, get) => ({
  corkboardOpen: false,
  splitViewOpen: false,
  splitOrientation: 'vertical',
  secondaryRelPath: null,
  secondarySummary: null,
  secondaryBody: '',
  secondaryDiskHash: '',
  secondaryReadOnly: false,
  secondaryIsDirty: false,
  secondarySaveStatus: 'idle',
  secondaryWordCount: 0,
  secondaryDocVersion: 0,

  setCorkboardOpen: (open: boolean) => set({ corkboardOpen: open }),
  toggleCorkboard: () => set((s) => ({ corkboardOpen: !s.corkboardOpen })),

  toggleSplitView: async () => {
    if (get().splitViewOpen) {
      await get().closeSplitView();
      return;
    }
    set({ splitViewOpen: true, corkboardOpen: false });
    if (!get().secondaryRelPath) {
      const ws = useWorkspaceStore.getState();
      const primary = useEditorStore.getState().relPath;
      const candidate =
        ws.snapshot?.sheets.find((s) => s.rel_path !== primary)?.rel_path ??
        ws.snapshot?.sheets[0]?.rel_path ??
        null;
      if (candidate) {
        await get().openSecondarySheet(candidate);
      }
    }
  },

  closeSplitView: async () => {
    await get().flushSecondarySheet();
    clearSecondaryTimer();
    set({ splitViewOpen: false });
  },

  setSplitOrientation: (orientation: SplitOrientation) => set({ splitOrientation: orientation }),

  openSheetInSplitView: async (relPath: string) => {
    set({ splitViewOpen: true, corkboardOpen: false });
    await get().openSecondarySheet(relPath);
  },

  openSecondarySheet: async (relPath: string) => {
    if (get().secondaryRelPath && get().secondaryRelPath !== relPath && get().secondaryIsDirty) {
      await get().flushSecondarySheet();
    }
    clearSecondaryTimer();

    // If same sheet as primary, sync from primary buffer to prevent self-conflict
    const primary = useEditorStore.getState();
    if (primary.relPath === relPath && primary.summary) {
      set((s) => ({
        secondaryRelPath: relPath,
        secondarySummary: primary.summary,
        secondaryBody: primary.bodyMarkdown,
        secondaryDiskHash: primary.diskHash,
        secondaryReadOnly: primary.readOnly,
        secondaryIsDirty: false,
        secondarySaveStatus: 'saved',
        secondaryWordCount: countWordsFast(primary.bodyMarkdown),
        secondaryDocVersion: s.secondaryDocVersion + 1,
      }));
      return;
    }

    const res = await clioBridge.readSheet(relPath);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return;
    }
    const doc = res.data;
    set((s) => ({
      secondaryRelPath: doc.summary.rel_path,
      secondarySummary: doc.summary,
      secondaryBody: doc.body_markdown,
      secondaryDiskHash: doc.disk_hash,
      secondaryReadOnly: doc.read_only,
      secondaryIsDirty: false,
      secondarySaveStatus: 'saved',
      secondaryWordCount: countWordsFast(doc.body_markdown),
      secondaryDocVersion: s.secondaryDocVersion + 1,
    }));
  },

  updateSecondaryDraft: (body: string) => {
    const cur = get();
    if (!cur.secondaryRelPath || cur.secondaryReadOnly) return;

    // If editing the exact same sheet open in primary, delegate to primary store
    const primary = useEditorStore.getState();
    if (primary.relPath === cur.secondaryRelPath) {
      primary.updateDraft(body);
      set({
        secondaryBody: body,
        secondaryWordCount: countWordsFast(body),
      });
      return;
    }

    if (body === cur.secondaryBody && !cur.secondaryIsDirty) return;
    set({
      secondaryBody: body,
      secondaryIsDirty: true,
      secondaryWordCount: countWordsFast(body),
      secondarySaveStatus: cur.secondarySaveStatus === 'error' ? 'error' : 'idle',
    });

    clearSecondaryTimer();
    secondaryTimer = setTimeout(() => {
      secondaryTimer = null;
      void get().flushSecondarySheet();
    }, AUTOSAVE_DEBOUNCE_MS);
  },

  flushSecondarySheet: async () => {
    clearSecondaryTimer();
    const cur = get();
    if (!cur.secondaryRelPath || !cur.secondaryIsDirty || cur.secondaryReadOnly) {
      return true;
    }
    // If same as primary, primary owns the save
    if (useEditorStore.getState().relPath === cur.secondaryRelPath) {
      return useEditorStore.getState().flushActiveSheet();
    }

    const targetPath = cur.secondaryRelPath;
    const bodyToSave = cur.secondaryBody;
    const expectedHash = cur.secondaryDiskHash;
    set({ secondarySaveStatus: 'saving' });

    const res = await clioBridge.saveSheet(targetPath, bodyToSave, expectedHash);
    if (res.status === 'error') {
      if (get().secondaryRelPath === targetPath) {
        set({ secondarySaveStatus: 'error', secondaryIsDirty: true });
      }
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }

    useWorkspaceStore.getState().applySnapshot(res.data.snapshot);
    if (get().secondaryRelPath === targetPath) {
      const stillEdited = get().secondaryBody !== bodyToSave;
      set({
        secondarySummary: res.data.summary,
        secondaryDiskHash: res.data.new_hash,
        secondaryIsDirty: stillEdited,
        secondarySaveStatus: stillEdited ? 'idle' : 'saved',
      });
    }
    return true;
  },

  reset: () => {
    clearSecondaryTimer();
    set({
      corkboardOpen: false,
      splitViewOpen: false,
      splitOrientation: 'vertical',
      secondaryRelPath: null,
      secondarySummary: null,
      secondaryBody: '',
      secondaryDiskHash: '',
      secondaryReadOnly: false,
      secondaryIsDirty: false,
      secondarySaveStatus: 'idle',
      secondaryWordCount: 0,
      secondaryDocVersion: 0,
    });
  },
}));

registerRootLifecycleHook('workbenchView', {
  flushForRoot: async (rootId, mountedRoots) => {
    const state = useWorkbenchViewStore.getState();
    if (
      state.secondaryRelPath &&
      state.secondaryIsDirty &&
      !state.secondaryReadOnly &&
      isPathInRoot(state.secondaryRelPath, rootId, mountedRoots)
    ) {
      const ok = await state.flushSecondarySheet();
      if (!ok || useWorkbenchViewStore.getState().secondaryIsDirty) {
        return false;
      }
    }
    return true;
  },
  cleanupForRoot: (rootId, mountedRoots) => {
    const state = useWorkbenchViewStore.getState();
    if (state.secondaryRelPath && isPathInRoot(state.secondaryRelPath, rootId, mountedRoots)) {
      clearSecondaryTimer();
      useWorkbenchViewStore.setState({
        secondaryRelPath: null,
        secondarySummary: null,
        secondaryBody: '',
        secondaryDiskHash: '',
        secondaryReadOnly: false,
        secondaryIsDirty: false,
        secondarySaveStatus: 'idle',
        secondaryWordCount: 0,
      });
    }
  },
});
