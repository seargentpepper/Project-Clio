import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetSummary, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { SheetListPane } from '../components/shell/SheetListPane';
import { getOrderedFilteredSheets, useWorkspaceStore } from '../store/workspaceStore';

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

  it('sheetlist_defaults_to_direct_sheets_and_toggles_subfolders_for_42_sample', async () => {
    const makeSheet = (relPath: string, folderRel: string, title: string): SheetSummary => ({
      rel_path: relPath,
      folder_rel_path: folderRel,
      file_name: relPath.split('/').pop() ?? relPath,
      title,
      excerpt: '',
      word_count: 100,
      char_count: 500,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    });

    const directSheets = Array.from({ length: 6 }, (_, i) =>
      makeSheet(`Scrivener/directa-${i + 1}.md`, 'Scrivener', `Directa ${i + 1}`),
    );
    const p1Sheets = Array.from({ length: 18 }, (_, i) =>
      makeSheet(`Scrivener/Parte 1/p1-${i + 1}.md`, 'Scrivener/Parte 1', `P1 ${i + 1}`),
    );
    const p2Sheets = Array.from({ length: 18 }, (_, i) =>
      makeSheet(`Scrivener/Parte 2/p2-${i + 1}.md`, 'Scrivener/Parte 2', `P2 ${i + 1}`),
    );

    const initialSnapshot: WorkspaceSnapshot = {
      root_path: '/demo',
      root_name: 'Demo',
      tree: {
        rel_path: '',
        name: 'Demo',
        loaded: true,
        sheet_count: 0,
        total_sheet_count: 42,
        children: [
          {
            rel_path: 'Scrivener',
            name: 'Scrivener',
            loaded: true,
            sheet_count: 6,
            total_sheet_count: 42,
            children: [
              {
                rel_path: 'Scrivener/Parte 1',
                name: 'Parte 1',
                loaded: false,
                sheet_count: 18,
                total_sheet_count: 18,
                children: [],
              },
              {
                rel_path: 'Scrivener/Parte 2',
                name: 'Parte 2',
                loaded: false,
                sheet_count: 18,
                total_sheet_count: 18,
                children: [],
              },
            ],
          },
        ],
      },
      sheets: directSheets,
    };

    const fullSnapshot: WorkspaceSnapshot = {
      ...initialSnapshot,
      tree: {
        ...initialSnapshot.tree,
        children: [
          {
            ...initialSnapshot.tree.children[0],
            children: initialSnapshot.tree.children[0].children.map((c) => ({
              ...c,
              loaded: true,
            })),
          },
        ],
      },
      sheets: [...directSheets, ...p1Sheets, ...p2Sheets],
    };

    const loadSpy = vi.spyOn(clioBridge, 'loadFolder').mockResolvedValue({
      status: 'ok',
      data: fullSnapshot,
    });

    useWorkspaceStore.setState({
      snapshot: initialSnapshot,
      selectedFolderRelPath: 'Scrivener',
      includeSubfolders: false,
    });

    render(<SheetListPane />);

    expect(screen.getAllByTestId(/^sheet-card-/)).toHaveLength(6);
    expect(screen.queryAllByTestId(/^sheet-origin-badge-/)).toHaveLength(0);

    fireEvent.click(screen.getByTestId('include-subfolders-toggle'));

    await waitFor(() => {
      expect(loadSpy).toHaveBeenCalledWith('Scrivener', true);
      expect(getOrderedFilteredSheets(useWorkspaceStore.getState())).toHaveLength(42);
    });

    expect(screen.getByTestId('include-subfolders-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('sheet-origin-badge-Scrivener/Parte 1/p1-1.md')).toHaveTextContent(
      'Parte 1',
    );
    loadSpy.mockRestore();
  });
});
