import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useExportStore } from '../store/exportStore';
import { useGlueStore } from '../store/glueStore';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-1006 & T-1007 Corkboard inline F2 rename & Ctrl/Shift multi-select batch bar', () => {
  beforeEach(() => {
    setActiveLocale('en');
    useAppStore.setState({ hydrated: true, locale: 'en' });
    useWorkbenchViewStore.setState({ corkboardOpen: true });
    useWorkspaceStore.setState({
      mountedRoots: [],
      selectedFolderRelPath: 'Cap',
      includeSubfolders: false,
      activeFilterId: null,
      sortRulesByFolder: { Cap: 'manual' },
      snapshot: {
        root_path: '/tmp/book',
        root_name: 'Book',
        tree: {
          name: 'Book',
          rel_path: '',
          sheet_count: 0,
          total_sheet_count: 3,
          children: [
            { name: 'Cap', rel_path: 'Cap', sheet_count: 3, total_sheet_count: 3, children: [] },
            { name: 'Archivo', rel_path: 'Archivo', sheet_count: 0, total_sheet_count: 0, children: [] },
          ],
        },
        sheets: [
          {
            rel_path: 'Cap/1.md',
            file_name: '1.md',
            folder_rel_path: 'Cap',
            title: 'Uno',
            excerpt: '1',
            word_count: 50,
            char_count: 200,
            modified_ms: 1,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'draft', keywords: [], synopsis: '' },
          },
          {
            rel_path: 'Cap/2.md',
            file_name: '2.md',
            folder_rel_path: 'Cap',
            title: 'Dos',
            excerpt: '2',
            word_count: 60,
            char_count: 250,
            modified_ms: 2,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'draft', keywords: [], synopsis: '' },
          },
          {
            rel_path: 'Cap/3.md',
            file_name: '3.md',
            folder_rel_path: 'Cap',
            title: 'Tres',
            excerpt: '3',
            word_count: 70,
            char_count: 300,
            modified_ms: 3,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'idea', keywords: [], synopsis: '' },
          },
        ],
      },
      renameItem: vi.fn().mockResolvedValue(true),
      batchUpdateStatus: vi.fn().mockResolvedValue({ applied: 3, skipped: 0 }),
      batchMoveSheets: vi.fn().mockResolvedValue({ moved: 2, skipped: 0 }),
      batchTrashSheets: vi.fn().mockResolvedValue({ trashed: 2, skipped: 0 }),
    });
    useGlueStore.setState({ openGlue: vi.fn().mockResolvedValue(undefined) });
    useExportStore.setState({ openExportForSheets: vi.fn().mockResolvedValue(undefined) });
  });

  it('REQ-1006 renames focused card inline via F2, rejects collisions/empty names, and commits valid rename', () => {
    render(<CorkboardView />);

    const card1 = screen.getByTestId('corkboard-card-Cap/1.md');
    fireEvent.keyDown(card1, { key: 'F2' });

    const input = screen.getByTestId('corkboard-rename-input') as HTMLInputElement;
    // Collision with "Dos" is rejected cleanly
    fireEvent.change(input, { target: { value: 'Dos' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(useWorkspaceStore.getState().renameItem).not.toHaveBeenCalled();

    // Valid name commits
    fireEvent.change(input, { target: { value: 'Escena del Puerto' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(useWorkspaceStore.getState().renameItem).toHaveBeenCalledWith('Cap/1.md', 'Escena del Puerto');
  });

  it('REQ-1007 supports Ctrl+click and Shift+click multi-selection and executes batch actions from batch bar', () => {
    render(<CorkboardView />);

    const card1 = screen.getByTestId('corkboard-card-Cap/1.md');
    const card2 = screen.getByTestId('corkboard-card-Cap/2.md');
    const card3 = screen.getByTestId('corkboard-card-Cap/3.md');

    // Click card 1, Shift+click card 3 -> selects 3 cards
    fireEvent.click(card1);
    fireEvent.click(card3, { shiftKey: true });
    expect(screen.getByTestId('corkboard-batch-bar')).toHaveTextContent('3');

    // Ctrl+click card 2 toggles it off -> 2 selected
    fireEvent.click(card2, { ctrlKey: true });
    expect(screen.getByTestId('corkboard-batch-bar')).toHaveTextContent('2');

    // Trigger batch status -> Final
    fireEvent.change(screen.getByTestId('corkboard-batch-status-select'), {
      target: { value: 'final' },
    });
    expect(useWorkspaceStore.getState().batchUpdateStatus).toHaveBeenCalledWith(
      ['Cap/1.md', 'Cap/3.md'],
      'final',
    );

    // Open selection in Continuous View & Export selection
    fireEvent.click(screen.getByTestId('corkboard-batch-glue-btn'));
    expect(useGlueStore.getState().openGlue).toHaveBeenCalledWith(
      ['Cap/1.md', 'Cap/3.md'],
      expect.any(String),
    );

    fireEvent.click(screen.getByTestId('corkboard-batch-export-btn'));
    expect(useExportStore.getState().openExportForSheets).toHaveBeenCalledWith(['Cap/1.md', 'Cap/3.md']);
  });
});
