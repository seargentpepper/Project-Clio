import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { LibrarySidebar } from '../components/shell/LibrarySidebar';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 1, total_sheet_count: 1 },
  sheets: [
    {
      rel_path: 'cap-1.md',
      folder_rel_path: '',
      file_name: 'cap-1.md',
      title: 'Cap 1',
      excerpt: 'Escena urgente',
      word_count: 100,
      char_count: 500,
      modified_ms: Date.now(),
      metadata: { keywords: ['revision'], status: 'revision', goal: 50 },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-311 SmartFilterModal CRUD and activation in LibrarySidebar', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkspaceStore.setState({ snapshot: SNAPSHOT });
  });

  it('creates, persists, activates, and deletes a custom smart filter', async () => {
    const saveSpy = vi.spyOn(clioBridge, 'saveAllFilters');
    const querySpy = vi.spyOn(clioBridge, 'querySmartFilter').mockResolvedValue({
      status: 'ok',
      data: SNAPSHOT.sheets,
    });

    render(<LibrarySidebar />);

    fireEvent.click(screen.getByTestId('new-smart-filter-btn'));
    expect(screen.getByTestId('smart-filter-modal')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('smart-filter-name-input'), {
      target: { value: 'Revisión urgente' },
    });
    fireEvent.change(screen.getByTestId('smart-filter-keywords-input'), {
      target: { value: 'revision' },
    });
    fireEvent.click(screen.getByTestId('smart-filter-save-btn'));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalled();
      expect(useWorkspaceStore.getState().savedFilters).toHaveLength(1);
    });

    const createdId = useWorkspaceStore.getState().savedFilters[0].id;
    const filterBtn = screen.getByText('Revisión urgente');
    fireEvent.click(filterBtn);

    await waitFor(() => {
      expect(querySpy).toHaveBeenCalled();
      expect(useWorkspaceStore.getState().activeFilterId).toBe(createdId);
      expect(useWorkspaceStore.getState().filterResultSheets).toHaveLength(1);
    });

    await useWorkspaceStore.getState().deleteSmartFilter(createdId);
    expect(useWorkspaceStore.getState().savedFilters).toHaveLength(0);
    expect(useWorkspaceStore.getState().activeFilterId).toBeNull();

    saveSpy.mockRestore();
    querySpy.mockRestore();
  });
});
