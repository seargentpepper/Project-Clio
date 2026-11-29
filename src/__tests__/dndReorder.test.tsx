import type { DragEndEvent } from '@dnd-kit/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { handleWorkbenchDragEnd } from '../components/shell/AppShell';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: {
    rel_path: '',
    name: 'Demo',
    children: [
      { rel_path: 'Acto-1', name: 'Acto-1', children: [], sheet_count: 2, total_sheet_count: 2 },
      { rel_path: 'Acto-2', name: 'Acto-2', children: [], sheet_count: 1, total_sheet_count: 1 },
    ],
    sheet_count: 0,
    total_sheet_count: 3,
  },
  sheets: [
    {
      rel_path: 'Acto-1/cap-1.md',
      folder_rel_path: 'Acto-1',
      file_name: 'cap-1.md',
      title: 'Cap 1',
      excerpt: '',
      word_count: 100,
      char_count: 500,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Acto-1/cap-2.md',
      folder_rel_path: 'Acto-1',
      file_name: 'cap-2.md',
      title: 'Cap 2',
      excerpt: '',
      word_count: 100,
      char_count: 500,
      modified_ms: 2000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Acto-2/cap-3.md',
      folder_rel_path: 'Acto-2',
      file_name: 'cap-3.md',
      title: 'Cap 3',
      excerpt: '',
      word_count: 100,
      char_count: 500,
      modified_ms: 3000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-310 Drag & Drop reorder, move, and rollback on failure', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkspaceStore.setState({ snapshot: SNAPSHOT, selectedFolderRelPath: 'Acto-1' });
  });

  it('reorders sheets within a folder and rolls back optimistically if persistence fails', async () => {
    const orderSpy = vi.spyOn(clioBridge, 'setFolderOrder').mockResolvedValueOnce({
      status: 'error',
      error: {
        code: 'IO_ATOMIC_WRITE_FAILED',
        category: 'io',
        message: 'disk full',
        user_key: 'Could not save preferences to disk',
        recoverable: true,
      },
    });

    const ok = await useWorkspaceStore
      .getState()
      .reorderFolderEntries('Acto-1', ['cap-2.md', 'cap-1.md']);
    expect(ok).toBe(false);
    expect(useWorkspaceStore.getState().snapshot?.sheets[0].file_name).toBe('cap-1.md');

    orderSpy.mockRestore();
  });

  it('handles sheet drag onto another folder and subfolder reorder', () => {
    const moveSpy = vi.spyOn(clioBridge, 'moveItem').mockResolvedValue({
      status: 'ok',
      data: { snapshot: SNAPSHOT, new_rel_path: 'Acto-2/cap-1.md', renamed_on_collision: false },
    });
    const orderSpy = vi.spyOn(clioBridge, 'setFolderOrder').mockResolvedValue({
      status: 'ok',
      data: SNAPSHOT,
    });

    handleWorkbenchDragEnd({
      active: {
        id: 'sheet:Acto-1/cap-1.md',
        data: {
          current: {
            kind: 'sheet',
            relPath: 'Acto-1/cap-1.md',
            folderRelPath: 'Acto-1',
            fileName: 'cap-1.md',
          },
        },
      },
      over: {
        id: 'folder:Acto-2',
        data: { current: { kind: 'folder', relPath: 'Acto-2', parentRelPath: '', name: 'Acto-2' } },
      },
    } as unknown as DragEndEvent);

    expect(moveSpy).toHaveBeenCalledWith('Acto-1/cap-1.md', 'Acto-2');

    handleWorkbenchDragEnd({
      active: {
        id: 'folder:Acto-2',
        data: { current: { kind: 'folder', relPath: 'Acto-2', parentRelPath: '', name: 'Acto-2' } },
      },
      over: {
        id: 'folder:Acto-1',
        data: { current: { kind: 'folder', relPath: 'Acto-1', parentRelPath: '', name: 'Acto-1' } },
      },
    } as unknown as DragEndEvent);

    expect(orderSpy).toHaveBeenCalledWith('', ['Acto-2', 'Acto-1']);

    moveSpy.mockRestore();
    orderSpy.mockRestore();
  });
});
