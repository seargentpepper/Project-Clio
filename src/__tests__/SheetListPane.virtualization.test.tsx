import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SheetSummary, WorkspaceSnapshot } from '../bridge/clioBridge';
import { SheetListPane } from '../components/shell/SheetListPane';
import { useWorkspaceStore } from '../store/workspaceStore';

function makeSnapshot(count: number): WorkspaceSnapshot {
  const sheets: SheetSummary[] = Array.from({ length: count }, (_, i) => ({
    rel_path: `Cap/sheet-${i + 1}.md`,
    folder_rel_path: 'Cap',
    file_name: `sheet-${i + 1}.md`,
    title: `Scene ${i + 1}`,
    excerpt: `Excerpt for scene ${i + 1}`,
    word_count: 100 + i,
    char_count: 500 + i,
    modified_ms: 1_700_000_000_000 + i * 1000,
    metadata: { keywords: i % 2 === 0 ? ['draft'] : ['revision'] },
    frontmatter_malformed: false,
    is_cloud_placeholder: false,
  }));
  return {
    root_path: '/demo',
    root_name: 'Demo',
    tree: {
      rel_path: '',
      name: 'Demo',
      children: [
        {
          rel_path: 'Cap',
          name: 'Cap',
          children: [],
          sheet_count: count,
          total_sheet_count: count,
        },
      ],
      sheet_count: 0,
      total_sheet_count: count,
    },
    sheets,
  };
}

describe('T-308 SheetListPane virtualization (500+ sheets)', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
  });

  it('mounts only a bounded virtualized slice of DOM nodes for 600 sheets', () => {
    useWorkspaceStore.setState({
      snapshot: makeSnapshot(600),
      selectedFolderRelPath: 'Cap',
    });

    render(<SheetListPane />);

    const renderedCards = screen.getAllByTestId(/^sheet-card-/);
    expect(renderedCards.length).toBeGreaterThan(0);
    expect(renderedCards.length).toBeLessThan(40);
    expect(screen.getByText('Scene 1')).toBeInTheDocument();
  });
});
