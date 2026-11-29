import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { SheetListPane } from '../components/shell/SheetListPane';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: {
    rel_path: '',
    name: 'Demo',
    children: [
      { rel_path: 'Notas', name: 'Notas', children: [], sheet_count: 3, total_sheet_count: 3 },
    ],
    sheet_count: 0,
    total_sheet_count: 3,
  },
  sheets: [
    {
      rel_path: 'Notas/zeta.md',
      folder_rel_path: 'Notas',
      file_name: 'zeta.md',
      title: 'Zeta',
      excerpt: '',
      word_count: 50,
      char_count: 200,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Notas/alfa.md',
      folder_rel_path: 'Notas',
      file_name: 'alfa.md',
      title: 'Alfa',
      excerpt: '',
      word_count: 300,
      char_count: 1200,
      modified_ms: 5000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Notas/medio.md',
      folder_rel_path: 'Notas',
      file_name: 'medio.md',
      title: 'Medio',
      excerpt: '',
      word_count: 150,
      char_count: 600,
      modified_ms: 3000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-309 SheetListPane sort rules per folder and freeze to manual', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkspaceStore.setState({
      snapshot: SNAPSHOT,
      selectedFolderRelPath: 'Notas',
    });
  });

  it('sorts by alpha_asc and freezes current sequence as manual order', async () => {
    const setOrderSpy = vi.spyOn(clioBridge, 'setFolderOrder').mockResolvedValue({
      status: 'ok',
      data: SNAPSHOT,
    });
    const setSortSpy = vi.spyOn(clioBridge, 'setSortRule').mockResolvedValue({
      status: 'ok',
      data: { rules: { Notas: 'alpha_asc' } },
    });

    render(<SheetListPane />);

    const select = screen.getByTestId('sheetlist-sort-select');
    fireEvent.change(select, { target: { value: 'alpha_asc' } });

    await waitFor(() => {
      expect(setSortSpy).toHaveBeenCalledWith('Notas', 'alpha_asc');
    });

    const cards = screen.getAllByTestId(/^sheet-card-/);
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'sheet-card-Notas/alfa.md',
      'sheet-card-Notas/medio.md',
      'sheet-card-Notas/zeta.md',
    ]);

    const freezeBtn = screen.getByTestId('freeze-manual-order-btn');
    fireEvent.click(freezeBtn);

    await waitFor(() => {
      expect(setOrderSpy).toHaveBeenCalledWith('Notas', ['alfa.md', 'medio.md', 'zeta.md']);
    });

    setOrderSpy.mockRestore();
    setSortSpy.mockRestore();
  });
});
