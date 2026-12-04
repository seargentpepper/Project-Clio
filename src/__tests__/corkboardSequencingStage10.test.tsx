import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-1004 & T-1006 Corkboard toolbar, sort, Alt+Arrow sequencing & freeze-to-manual', () => {
  beforeEach(() => {
    setActiveLocale('en');
    useAppStore.setState({
      hydrated: true,
      locale: 'en',
      layout: {
        library_open: false,
        sheet_list_open: false,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
        library_width: null,
        sheet_list_width: null,
      },
    });
    useWorkbenchViewStore.setState({ corkboardOpen: true });
    useWorkspaceStore.setState({
      mountedRoots: [],
      selectedFolderRelPath: 'Acto 1',
      includeSubfolders: false,
      activeFilterId: null,
      sortRulesByFolder: { 'Acto 1': 'manual' },
      snapshot: {
        root_path: '/tmp/book',
        root_name: 'Book',
        tree: {
          name: 'Book',
          rel_path: '',
          sheet_count: 0,
          total_sheet_count: 2,
          children: [
            { name: 'Acto 1', rel_path: 'Acto 1', sheet_count: 2, total_sheet_count: 2, children: [] },
          ],
        },
        sheets: [
          {
            rel_path: 'Acto 1/a.md',
            file_name: 'a.md',
            folder_rel_path: 'Acto 1',
            title: 'Escena A',
            excerpt: 'A',
            word_count: 100,
            char_count: 400,
            modified_ms: 10,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'draft', keywords: [], synopsis: '' },
          },
          {
            rel_path: 'Acto 1/b.md',
            file_name: 'b.md',
            folder_rel_path: 'Acto 1',
            title: 'Escena B',
            excerpt: 'B',
            word_count: 200,
            char_count: 800,
            modified_ms: 20,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'final', keywords: [], synopsis: '' },
          },
        ],
      },
      createSheet: vi.fn().mockResolvedValue(true),
      setFolderSortRule: vi.fn().mockResolvedValue(undefined),
      freezeSortAsManualOrder: vi.fn().mockResolvedValue(true),
      sequenceSheet: vi.fn().mockResolvedValue(true),
    });
  });

  it('REQ-1005 renders integrated toolbar (+ New Card, sort select, Freeze) even with side panels hidden, and disables manual reorder in global All Sheets', () => {
    render(<CorkboardView />);

    const newCardBtn = screen.getByTestId('corkboard-new-card-btn');
    fireEvent.click(newCardBtn);
    expect(useWorkspaceStore.getState().createSheet).toHaveBeenCalled();

    const sortSelect = screen.getByTestId('corkboard-sort-select') as HTMLSelectElement;
    fireEvent.change(sortSelect, { target: { value: 'alpha_asc' } });
    expect(useWorkspaceStore.getState().setFolderSortRule).toHaveBeenCalledWith('Acto 1', 'alpha_asc');

    // Switch to global "All Sheets" -> shows global reorder-disabled indicator
    act(() => {
      useWorkspaceStore.setState({ selectedFolderRelPath: null });
    });
    expect(screen.getByTestId('corkboard-global-reorder-note')).toBeInTheDocument();
  });

  it('REQ-1003 supports Alt+Arrow sequencing on focused card (not in synopsis textarea) and offers one-click freeze-and-apply when sorted automatically', () => {
    render(<CorkboardView />);

    const cardA = screen.getByTestId('corkboard-card-Acto 1/a.md');
    fireEvent.keyDown(cardA, { key: 'ArrowRight', altKey: true });
    expect(useWorkspaceStore.getState().sequenceSheet).toHaveBeenCalledWith('Acto 1/a.md', 'next', false);

    // Alt+Arrow inside synopsis textarea does NOT trigger card sequencing
    const synTextarea = screen.getByTestId('corkboard-synopsis-Acto 1/a.md');
    fireEvent.keyDown(synTextarea, { key: 'ArrowLeft', altKey: true });
    expect(useWorkspaceStore.getState().sequenceSheet).toHaveBeenCalledTimes(1);

    // Non-manual sort offers direct "Freeze current order as manual and apply" flow
    act(() => {
      useWorkspaceStore.setState({ sortRulesByFolder: { 'Acto 1': 'alpha_asc' } });
    });
    fireEvent.keyDown(cardA, { key: 'ArrowRight', altKey: true });
    const freezeApplyBtn = screen.getByTestId('corkboard-freeze-and-apply-btn');
    fireEvent.click(freezeApplyBtn);
    expect(useWorkspaceStore.getState().sequenceSheet).toHaveBeenCalledWith('Acto 1/a.md', 'next', true);
  });
});
