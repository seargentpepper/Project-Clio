import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkspaceSnapshot } from '../bridge/clioBridge';
import { SheetListPane } from '../components/shell/SheetListPane';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: {
    rel_path: '',
    name: 'Demo',
    children: [],
    sheet_count: 3,
    total_sheet_count: 3,
  },
  sheets: [
    {
      rel_path: 'a.md',
      folder_rel_path: '',
      file_name: 'a.md',
      title: 'Tormenta en el puerto',
      excerpt: 'Las olas golpeaban el muelle.',
      word_count: 120,
      char_count: 600,
      modified_ms: 1000,
      metadata: { keywords: ['clima'] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'b.md',
      folder_rel_path: '',
      file_name: 'b.md',
      title: 'Silencio',
      excerpt: 'El bosque descansaba.',
      word_count: 80,
      char_count: 400,
      modified_ms: 2000,
      metadata: { keywords: ['calma'] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'c.md',
      folder_rel_path: '',
      file_name: 'c.md',
      title: 'Regreso',
      excerpt: 'Tras la tormenta llegó el alba.',
      word_count: 200,
      char_count: 900,
      modified_ms: 3000,
      metadata: { keywords: ['final'] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-308 SheetListPane quick search', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkspaceStore.setState({
      snapshot: SNAPSHOT,
      selectedFolderRelPath: '',
    });
  });

  it('filters live by title/excerpt/keywords and clears on Escape', () => {
    render(<SheetListPane />);
    expect(screen.getAllByTestId(/^sheet-card-/)).toHaveLength(3);

    const input = screen.getByTestId('sheetlist-quick-search');
    fireEvent.change(input, { target: { value: 'tormenta' } });

    const matched = screen.getAllByTestId(/^sheet-card-/);
    expect(matched).toHaveLength(2);
    expect(screen.getByTestId('sheet-card-a.md')).toBeInTheDocument();
    expect(screen.getByTestId('sheet-card-c.md')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(useWorkspaceStore.getState().quickSearchQuery).toBe('');
    expect(screen.getAllByTestId(/^sheet-card-/)).toHaveLength(3);
  });
});
