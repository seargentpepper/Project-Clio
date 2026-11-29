import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { InspectorDrawer } from '../components/shell/InspectorDrawer';
import { registerEditorActions } from '../editor/editorActions';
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
      excerpt: '',
      word_count: 10,
      char_count: 50,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-408 InspectorDrawer Notes and clickable inline comments', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useInspectorStore.getState().reset();
    useEditorStore.getState().reset();
    useWorkspaceStore.setState({ snapshot: SNAPSHOT, selectedSheetRelPath: 'cap.md' });
    useEditorStore.setState({
      relPath: 'cap.md',
      bodyMarkdown: 'Inicio %%revisar fecha%% medio {++ampliar escena++} fin.',
    });
    useInspectorStore.setState({ activeTab: 'notes' });
  });

  it('extracts %%comments%% and {++notes++}, jumps editor cursor on click, and saves coupled notes', async () => {
    const jumpSpy = vi.fn();
    registerEditorActions({
      jumpToOffset: jumpSpy,
      extractSelection: () => null,
      insertAtCursor: () => false,
    });
    const saveNotesSpy = vi.spyOn(clioBridge, 'saveSheetNotes').mockResolvedValue({
      status: 'ok',
      data: 'Nota privada',
    });

    render(<InspectorDrawer />);

    const ann0 = screen.getByTestId('inspector-annotation-0');
    const ann1 = screen.getByTestId('inspector-annotation-1');
    expect(ann0).toHaveTextContent('revisar fecha');
    expect(ann1).toHaveTextContent('ampliar escena');

    fireEvent.click(ann1);
    expect(jumpSpy).toHaveBeenCalledWith(31);

    fireEvent.change(screen.getByTestId('inspector-notes-textarea'), {
      target: { value: 'Nota privada' },
    });
    fireEvent.click(screen.getByTestId('inspector-save-notes-btn'));

    await waitFor(() => {
      expect(saveNotesSpy).toHaveBeenCalledWith('cap.md', 'Nota privada');
    });

    registerEditorActions(null);
    saveNotesSpy.mockRestore();
  });
});
