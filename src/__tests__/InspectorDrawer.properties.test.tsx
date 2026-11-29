import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { InspectorDrawer } from '../components/shell/InspectorDrawer';
import { useEditorStore } from '../store/editorStore';
import { useInspectorStore } from '../store/inspectorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 1, total_sheet_count: 1 },
  sheets: [
    {
      rel_path: 'cap.md',
      folder_rel_path: '',
      file_name: 'cap.md',
      title: 'Cap',
      excerpt: 'Body',
      word_count: 100,
      char_count: 500,
      modified_ms: 1000,
      metadata: { keywords: ['base'], status: 'draft', goal: 1000 },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-407 InspectorDrawer YAML properties editing', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useInspectorStore.getState().reset();
    useEditorStore.getState().reset();
    useWorkspaceStore.setState({ snapshot: SNAPSHOT, selectedSheetRelPath: 'cap.md' });
    useEditorStore.setState({ relPath: 'cap.md', diskHash: 'old-hash' });
    useInspectorStore.setState({ activeTab: 'properties' });
  });

  it('updates YAML metadata via sheet_update_meta and syncs editorStore diskHash', async () => {
    const spy = vi.spyOn(clioBridge, 'updateSheetMeta').mockResolvedValue({
      status: 'ok',
      data: {
        snapshot: SNAPSHOT,
        summary: {
          ...SNAPSHOT.sheets[0],
          metadata: { keywords: ['base', 'climax'], status: 'revision', goal: 1000 },
        },
        new_hash: 'new-yaml-hash',
      },
    });

    render(<InspectorDrawer />);

    fireEvent.change(screen.getByTestId('inspector-status-select'), {
      target: { value: 'revision' },
    });

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith('cap.md', { status: 'revision', clear_status: false });
      expect(useEditorStore.getState().diskHash).toBe('new-yaml-hash');
    });

    spy.mockRestore();
  });
});
