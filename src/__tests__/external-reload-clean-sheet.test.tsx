import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-205 / REQ-211: External reload on clean sheet', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
  });

  it('reloads active sheet silently when clean and updates disk_hash without conflict', async () => {
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    const relPath = 'Act 1/Scenes/01-arrival.md';
    await useEditorStore.getState().openSheet(relPath);

    const initialHash = useEditorStore.getState().diskHash;
    expect(useEditorStore.getState().isDirty).toBe(false);

    const readSpy = vi.spyOn(clioBridge, 'readSheet').mockResolvedValueOnce({
      status: 'ok',
      data: {
        summary: useWorkspaceStore.getState().snapshot!.sheets[0],
        body_markdown: '# Arrival Updated Externally\n\nNew paragraph from Syncthing.',
        disk_hash: 'external-hash-2',
        read_only: false,
      },
    });

    await useEditorStore.getState().handleExternalSheetChange(relPath);

    expect(readSpy).toHaveBeenCalledWith(relPath);
    expect(useEditorStore.getState().bodyMarkdown).toContain('New paragraph from Syncthing.');
    expect(useEditorStore.getState().diskHash).toBe('external-hash-2');
    expect(useEditorStore.getState().diskHash).not.toBe(initialHash);
    expect(useEditorStore.getState().isDirty).toBe(false);
    expect(useEditorStore.getState().externalReloadSeq).toBeGreaterThan(0);
  });
});
