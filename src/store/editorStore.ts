import { toast } from 'sonner';
import { create } from 'zustand';
import { clioBridge, type SheetSummary } from '../bridge/clioBridge';
import { t } from '../i18n';
import { useWorkspaceStore } from './workspaceStore';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const AUTOSAVE_DEBOUNCE_MS = 800;

export function countWordsFast(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export interface EditorState {
  relPath: string | null;
  summary: SheetSummary | null;
  bodyMarkdown: string;
  diskHash: string;
  readOnly: boolean;
  frontmatterMalformed: boolean;
  errorCode: string | null;
  loading: boolean;
  isDirty: boolean;
  saveStatus: SaveStatus;
  liveWordCount: number;
  typingFadeActive: boolean;
  closeConfirmOpen: boolean;
  externalReloadSeq: number;
  docVersion: number;
  openSheet: (relPath: string) => Promise<void>;
  updateDraft: (bodyMarkdown: string) => void;
  flushActiveSheet: () => Promise<boolean>;
  handleExternalSheetChange: (relPath: string) => Promise<void>;
  setTypingFadeActive: (active: boolean) => void;
  setCloseConfirmOpen: (open: boolean) => void;
  requestWindowClose: () => Promise<void>;
  syncDiskHash: (relPath: string, newHash: string, summary?: SheetSummary) => void;
  reset: () => void;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let openRequestSeq = 0;
let inFlightSave: Promise<boolean> | null = null;
let conflictUnlisten: (() => void) | null = null;

function clearDebounce(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

async function ensureConflictSubscription(): Promise<void> {
  if (conflictUnlisten) return;
  try {
    conflictUnlisten = await clioBridge.onConflictResolved((event) => {
      toast.warning(
        `${t('External edit detected — conflicting copy saved alongside')}: ${event.conflict_file_name}`,
        { id: `clio-conflict-${event.conflict_rel_path}`, duration: 5500 },
      );
    });
  } catch {
    // Non-fatal in isolated test environments
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  relPath: null,
  summary: null,
  bodyMarkdown: '',
  diskHash: '',
  readOnly: false,
  frontmatterMalformed: false,
  errorCode: null,
  loading: false,
  isDirty: false,
  saveStatus: 'idle',
  liveWordCount: 0,
  typingFadeActive: false,
  closeConfirmOpen: false,
  externalReloadSeq: 0,
  docVersion: 0,

  openSheet: async (relPath: string) => {
    const prev = get();
    if (prev.relPath && prev.relPath !== relPath && prev.isDirty && !prev.readOnly) {
      await get().flushActiveSheet();
    }

    clearDebounce();
    const seq = ++openRequestSeq;
    set({
      relPath,
      loading: true,
      errorCode: null,
    });

    await ensureConflictSubscription();

    try {
      const res = await clioBridge.readSheet(relPath);
      if (seq !== openRequestSeq) return;

      if (res.status === 'error') {
        set({
          summary: null,
          bodyMarkdown: '',
          diskHash: '',
          readOnly: false,
          frontmatterMalformed: false,
          errorCode: res.error.code,
          loading: false,
          isDirty: false,
          saveStatus: 'idle',
          liveWordCount: 0,
        });
        return;
      }

      const doc = res.data;
      set((state) => ({
        relPath: doc.summary.rel_path,
        summary: doc.summary,
        bodyMarkdown: doc.body_markdown,
        diskHash: doc.disk_hash,
        readOnly: doc.read_only,
        frontmatterMalformed: doc.summary.frontmatter_malformed,
        errorCode: null,
        loading: false,
        isDirty: false,
        saveStatus: 'saved',
        liveWordCount: countWordsFast(doc.body_markdown),
        docVersion: state.docVersion + 1,
      }));
    } catch {
      if (seq !== openRequestSeq) return;
      set({
        summary: null,
        bodyMarkdown: '',
        diskHash: '',
        readOnly: false,
        frontmatterMalformed: false,
        errorCode: 'INTERNAL_UNEXPECTED',
        loading: false,
        isDirty: false,
        saveStatus: 'error',
      });
    }
  },

  updateDraft: (bodyMarkdown: string) => {
    const cur = get();
    if (!cur.relPath || cur.readOnly) return;
    if (bodyMarkdown === cur.bodyMarkdown && !cur.isDirty) return;

    set({
      bodyMarkdown,
      isDirty: true,
      liveWordCount: countWordsFast(bodyMarkdown),
      typingFadeActive: true,
      saveStatus: cur.saveStatus === 'error' ? 'error' : 'idle',
    });

    clearDebounce();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void get().flushActiveSheet();
    }, AUTOSAVE_DEBOUNCE_MS);
  },

  flushActiveSheet: async () => {
    clearDebounce();
    if (inFlightSave) {
      await inFlightSave;
    }

    const cur = get();
    if (!cur.relPath || !cur.isDirty || cur.readOnly) {
      return true;
    }

    const targetRelPath = cur.relPath;
    const bodyToSave = cur.bodyMarkdown;
    const expectedHash = cur.diskHash;

    set({ saveStatus: 'saving' });

    const runSave = async (): Promise<boolean> => {
      try {
        const res = await clioBridge.saveSheet(targetRelPath, bodyToSave, expectedHash);
        const latest = get();
        const stillSameSheet = latest.relPath === targetRelPath;

        if (res.status === 'error') {
          if (stillSameSheet) {
            set({ saveStatus: 'error', isDirty: true });
          }
          toast.error(t(res.error.user_key), {
            id: 'clio-sheet-save-error',
            duration: 4500,
          });
          return false;
        }

        const saved = res.data;
        useWorkspaceStore.getState().applySnapshot(saved.snapshot);

        if (saved.outcome === 'conflict_resolved') {
          const conflictName = saved.conflict_rel_path?.split('/').pop() ?? '';
          toast.warning(
            conflictName
              ? `${t('External edit detected — conflicting copy saved alongside')}: ${conflictName}`
              : t('External edit detected — conflicting copy saved alongside'),
            { id: `clio-conflict-${saved.conflict_rel_path ?? targetRelPath}`, duration: 5500 },
          );
        }

        if (stillSameSheet) {
          const editedDuringFlight = latest.bodyMarkdown !== bodyToSave;
          set({
            diskHash: saved.new_hash,
            summary: saved.summary,
            isDirty: editedDuringFlight,
            saveStatus: editedDuringFlight ? 'idle' : 'saved',
          });
          useWorkspaceStore.setState({
            activePreview: {
              summary: saved.summary,
              body_markdown: latest.bodyMarkdown,
            },
          });
        }
        return true;
      } catch {
        if (get().relPath === targetRelPath) {
          set({ saveStatus: 'error', isDirty: true });
        }
        toast.error(t('Something unexpected occurred — your session remains active'), {
          id: 'clio-sheet-save-error',
          duration: 4500,
        });
        return false;
      } finally {
        inFlightSave = null;
      }
    };

    inFlightSave = runSave();
    return inFlightSave;
  },

  handleExternalSheetChange: async (relPath: string) => {
    const cur = get();
    if (cur.relPath !== relPath) return;

    if (cur.isDirty && !cur.readOnly) {
      await get().flushActiveSheet();
      return;
    }

    const seq = ++openRequestSeq;
    const res = await clioBridge.readSheet(relPath);
    if (seq !== openRequestSeq || get().relPath !== relPath) return;

    if (res.status === 'ok') {
      const doc = res.data;
      if (doc.disk_hash === get().diskHash && doc.body_markdown === get().bodyMarkdown) {
        return;
      }
      set((state) => ({
        summary: doc.summary,
        bodyMarkdown: doc.body_markdown,
        diskHash: doc.disk_hash,
        readOnly: doc.read_only,
        frontmatterMalformed: doc.summary.frontmatter_malformed,
        errorCode: null,
        isDirty: false,
        saveStatus: 'saved',
        liveWordCount: countWordsFast(doc.body_markdown),
        externalReloadSeq: state.externalReloadSeq + 1,
        docVersion: state.docVersion + 1,
      }));
    }
  },

  setTypingFadeActive: (active: boolean) => {
    if (get().typingFadeActive !== active) {
      set({ typingFadeActive: active });
    }
  },

  setCloseConfirmOpen: (open: boolean) => {
    set({ closeConfirmOpen: open });
  },

  requestWindowClose: async () => {
    if (get().isDirty && !get().readOnly) {
      set({ closeConfirmOpen: true });
      return;
    }
    await clioBridge.closeWindow();
  },

  syncDiskHash: (relPath: string, newHash: string, summary?: SheetSummary) => {
    const cur = get();
    if (cur.relPath !== relPath) return;
    set({
      diskHash: newHash,
      summary: summary ?? cur.summary,
    });
  },

  reset: () => {
    clearDebounce();
    openRequestSeq += 1;
    inFlightSave = null;
    if (conflictUnlisten) {
      conflictUnlisten();
      conflictUnlisten = null;
    }
    set({
      relPath: null,
      summary: null,
      bodyMarkdown: '',
      diskHash: '',
      readOnly: false,
      frontmatterMalformed: false,
      errorCode: null,
      loading: false,
      isDirty: false,
      saveStatus: 'idle',
      liveWordCount: 0,
      typingFadeActive: false,
      closeConfirmOpen: false,
      externalReloadSeq: 0,
      docVersion: 0,
    });
  },
}));
