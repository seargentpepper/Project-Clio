import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { clioBridge } from '../bridge/clioBridge';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-205 / REQ-212: Non-destructive conflict resolution', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
  });

  it('keeps local draft and notifies discreetly when save detects external divergence', async () => {
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    const relPath = 'Act 1/Scenes/01-arrival.md';
    await useEditorStore.getState().openSheet(relPath);

    const snap = useWorkspaceStore.getState().snapshot!;
    const toastSpy = vi.spyOn(toast, 'warning');
    vi.spyOn(clioBridge, 'saveSheet').mockResolvedValueOnce({
      status: 'ok',
      data: {
        outcome: 'conflict_resolved',
        new_hash: 'resolved-hash-local',
        summary: snap.sheets[0],
        snapshot: snap,
        conflict_rel_path: 'Act 1/Scenes/01-arrival (conflicto 2026-11-29 08-45-00).md',
      },
    });

    useEditorStore.getState().updateDraft('# Arrival\n\nLocal author edits.');
    expect(useEditorStore.getState().isDirty).toBe(true);

    const saved = await useEditorStore.getState().flushActiveSheet();
    expect(saved).toBe(true);
    expect(useEditorStore.getState().bodyMarkdown).toContain('Local author edits.');
    expect(useEditorStore.getState().diskHash).toBe('resolved-hash-local');
    expect(useEditorStore.getState().isDirty).toBe(false);
    expect(toastSpy).toHaveBeenCalled();
  });
});
