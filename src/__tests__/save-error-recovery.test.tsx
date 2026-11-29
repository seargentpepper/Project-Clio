import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { clioBridge } from '../bridge/clioBridge';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-205 / REQ-213: Save error recovery without data loss', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
  });

  it('retains dirty draft in memory on write failure and persists on retry', async () => {
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    const relPath = 'Act 1/Scenes/01-arrival.md';
    await useEditorStore.getState().openSheet(relPath);

    const snap = useWorkspaceStore.getState().snapshot!;
    const toastErrSpy = vi.spyOn(toast, 'error');
    const saveSpy = vi
      .spyOn(clioBridge, 'saveSheet')
      .mockResolvedValueOnce({
        status: 'error',
        error: {
          code: 'IO_PERMISSION_DENIED',
          category: 'io',
          message: 'readonly file',
          user_key: 'Could not save preferences to disk — permission denied',
          recoverable: true,
        },
      })
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          outcome: 'saved',
          new_hash: 'retried-hash-ok',
          summary: snap.sheets[0],
          snapshot: snap,
          conflict_rel_path: null,
        },
      });

    useEditorStore.getState().updateDraft('# Arrival\n\nWords that must never be lost.');
    const firstAttempt = await useEditorStore.getState().flushActiveSheet();

    expect(firstAttempt).toBe(false);
    expect(useEditorStore.getState().isDirty).toBe(true);
    expect(useEditorStore.getState().saveStatus).toBe('error');
    expect(useEditorStore.getState().bodyMarkdown).toContain('Words that must never be lost.');
    expect(toastErrSpy).toHaveBeenCalled();

    const retryAttempt = await useEditorStore.getState().flushActiveSheet();
    expect(retryAttempt).toBe(true);
    expect(saveSpy).toHaveBeenCalledTimes(2);
    expect(useEditorStore.getState().isDirty).toBe(false);
    expect(useEditorStore.getState().saveStatus).toBe('saved');
    expect(useEditorStore.getState().diskHash).toBe('retried-hash-ok');
  });
});
