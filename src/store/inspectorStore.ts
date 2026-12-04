import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type DailyCountsPayload,
  type DarlingEntry,
  type SheetMetaPatch,
  type SnapshotDiffResult,
  type SnapshotEntry,
} from '../bridge/clioBridge';
import { t } from '../i18n';
import { useEditorStore } from './editorStore';
import { useWorkspaceStore } from './workspaceStore';

export type InspectorTab = 'goals' | 'properties' | 'notes' | 'snapshots';

export interface InspectorState {
  activeTab: InspectorTab;
  dailyCounts: DailyCountsPayload;
  notesByPath: Record<string, string>;
  snapshotsByPath: Record<string, SnapshotEntry[]>;
  activeDiff: SnapshotDiffResult | null;
  activeDiffRelPath: string | null;
  darlings: DarlingEntry[];
  darlingsOpen: boolean;
  setActiveTab: (tab: InspectorTab) => void;
  setDarlingsOpen: (open: boolean) => void;
  loadDailyCounts: () => Promise<void>;
  updateSheetMeta: (relPath: string, patch: SheetMetaPatch) => Promise<boolean>;
  loadSheetNotes: (relPath: string) => Promise<void>;
  saveSheetNotes: (relPath: string, notes: string) => Promise<boolean>;
  loadSnapshots: (relPath: string) => Promise<void>;
  takeManualSnapshot: (relPath: string, label?: string | null) => Promise<boolean>;
  openSnapshotDiff: (relPath: string, snapshotId: string) => Promise<void>;
  closeSnapshotDiff: () => void;
  restoreSnapshot: (relPath: string, snapshotId: string) => Promise<boolean>;
  loadDarlings: () => Promise<void>;
  stashDarling: (sourceRelPath: string, markdown: string) => Promise<boolean>;
  deleteDarling: (id: string) => Promise<boolean>;
  reset: () => void;
}

const EMPTY_DAILY: DailyCountsPayload = {
  entries: [],
  today_words: 0,
  streak_days: 0,
};

export const useInspectorStore = create<InspectorState>((set, get) => ({
  activeTab: 'goals',
  dailyCounts: EMPTY_DAILY,
  notesByPath: {},
  snapshotsByPath: {},
  activeDiff: null,
  activeDiffRelPath: null,
  darlings: [],
  darlingsOpen: false,

  setActiveTab: (tab) => set({ activeTab: tab }),
  setDarlingsOpen: (open) => set({ darlingsOpen: open }),

  loadDailyCounts: async () => {
    try {
      const res = await clioBridge.getDailyCounts();
      if (res.status === 'ok') {
        set({ dailyCounts: res.data });
      }
    } catch {
      // Non-fatal in test environments
    }
  },

  updateSheetMeta: async (relPath: string, patch: SheetMetaPatch) => {
    const res = await clioBridge.updateSheetMeta(relPath, patch);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    useWorkspaceStore.getState().applySnapshot(res.data.snapshot);
    useEditorStore.getState().syncDiskHash(relPath, res.data.new_hash, res.data.summary);
    return true;
  },

  loadSheetNotes: async (relPath: string) => {
    try {
      const res = await clioBridge.getSheetNotes(relPath);
      if (res.status === 'ok') {
        set((state) => ({
          notesByPath: { ...state.notesByPath, [relPath]: res.data },
        }));
      }
    } catch {
      // Non-fatal
    }
  },

  saveSheetNotes: async (relPath: string, notes: string) => {
    set((state) => ({
      notesByPath: { ...state.notesByPath, [relPath]: notes },
    }));
    const res = await clioBridge.saveSheetNotes(relPath, notes);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    return true;
  },

  loadSnapshots: async (relPath: string) => {
    try {
      const res = await clioBridge.listSnapshots(relPath);
      if (res.status === 'ok') {
        set((state) => ({
          snapshotsByPath: { ...state.snapshotsByPath, [relPath]: res.data },
        }));
      }
    } catch {
      // Non-fatal
    }
  },

  takeManualSnapshot: async (relPath: string, label: string | null = null) => {
    await useEditorStore.getState().flushActiveSheet();
    const res = await clioBridge.takeSnapshot(relPath, 'manual', label);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    await get().loadSnapshots(relPath);
    toast.success(t('Snapshot saved'), { duration: 2500 });
    return true;
  },

  openSnapshotDiff: async (relPath: string, snapshotId: string) => {
    await useEditorStore.getState().flushActiveSheet();
    const res = await clioBridge.diffSnapshot(relPath, snapshotId);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return;
    }
    set({ activeDiff: res.data, activeDiffRelPath: relPath });
  },

  closeSnapshotDiff: () => {
    set({ activeDiff: null, activeDiffRelPath: null });
  },

  restoreSnapshot: async (relPath: string, snapshotId: string) => {
    const res = await clioBridge.restoreSnapshot(relPath, snapshotId);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    useWorkspaceStore.getState().applySnapshot(res.data.snapshot);
    await useEditorStore.getState().openSheet(relPath);
    await get().loadSnapshots(relPath);
    set({ activeDiff: null, activeDiffRelPath: null });
    toast.success(t('Snapshot restored (safety backup saved)'), { duration: 3500 });
    return true;
  },

  loadDarlings: async () => {
    try {
      const res = await clioBridge.listDarlings();
      if (res.status === 'ok') {
        set({ darlings: res.data.entries });
        if (res.data.recovered_from_corruption) {
          toast.warning(t('Darlings file was corrupted and reset safely'), { duration: 4500 });
        }
      }
    } catch {
      // Non-fatal
    }
  },

  stashDarling: async (sourceRelPath: string, markdown: string) => {
    if (!markdown.trim()) {
      toast.warning(t('Select text first to save in Saved Clippings'), { duration: 3000 });
      return false;
    }
    const res = await clioBridge.stashDarling(sourceRelPath, markdown);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set((state) => ({ darlings: [res.data, ...state.darlings] }));
    toast.success(t('Saved to Saved Clippings'), { duration: 2500 });
    return true;
  },

  deleteDarling: async (id: string) => {
    const res = await clioBridge.deleteDarling(id);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key), { duration: 4000 });
      return false;
    }
    set({ darlings: res.data.entries });
    return true;
  },

  reset: () => {
    set({
      activeTab: 'goals',
      dailyCounts: EMPTY_DAILY,
      notesByPath: {},
      snapshotsByPath: {},
      activeDiff: null,
      activeDiffRelPath: null,
      darlings: [],
      darlingsOpen: false,
    });
  },
}));
