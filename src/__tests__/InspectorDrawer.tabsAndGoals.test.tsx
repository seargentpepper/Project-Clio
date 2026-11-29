import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkspaceSnapshot } from '../bridge/clioBridge';
import { InspectorDrawer } from '../components/shell/InspectorDrawer';
import { useEditorStore } from '../store/editorStore';
import { useInspectorStore } from '../store/inspectorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Novela',
  tree: {
    rel_path: '',
    name: 'Novela',
    children: [
      {
        rel_path: 'Acto-1',
        name: 'Acto-1',
        children: [
          {
            rel_path: 'Acto-1/Escenas',
            name: 'Escenas',
            children: [],
            sheet_count: 1,
            total_sheet_count: 1,
          },
        ],
        sheet_count: 1,
        total_sheet_count: 2,
      },
    ],
    sheet_count: 0,
    total_sheet_count: 2,
  },
  sheets: [
    {
      rel_path: 'Acto-1/intro.md',
      folder_rel_path: 'Acto-1',
      file_name: 'intro.md',
      title: 'Intro',
      excerpt: 'Uno dos.',
      word_count: 450,
      char_count: 2200,
      modified_ms: 1000,
      metadata: { goal: 1000, keywords: ['acto1'], status: 'draft' },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Acto-1/Escenas/e1.md',
      folder_rel_path: 'Acto-1/Escenas',
      file_name: 'e1.md',
      title: 'Escena 1',
      excerpt: 'Tres cuatro.',
      word_count: 1550,
      char_count: 7000,
      modified_ms: 2000,
      metadata: { goal: 2000, keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-407 InspectorDrawer 4 tabs, metrics, and cascade folder aggregation', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useInspectorStore.getState().reset();
    useEditorStore.getState().reset();
    useWorkspaceStore.setState({
      snapshot: SNAPSHOT,
      selectedFolderRelPath: 'Acto-1',
      selectedSheetRelPath: 'Acto-1/intro.md',
    });
    useEditorStore.setState({
      relPath: 'Acto-1/intro.md',
      bodyMarkdown: 'Primera oración. Segunda oración! Tercera?',
      liveWordCount: 450,
    });
  });

  it('shows goal ring, sentence/reading stats, folder cascade sum (2000 words), and switches all 4 tabs', () => {
    render(<InspectorDrawer />);

    expect(screen.getByTestId('inspector-sentence-count')).toHaveTextContent('3');
    expect(screen.getByTestId('inspector-reading-time')).toHaveTextContent('3 min');
    expect(screen.getByTestId('inspector-folder-cascade')).toHaveTextContent('2,000');

    fireEvent.click(screen.getByTestId('inspector-tab-properties'));
    expect(screen.getByTestId('inspector-properties-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('inspector-tab-notes'));
    expect(screen.getByTestId('inspector-notes-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('inspector-tab-snapshots'));
    expect(screen.getByTestId('inspector-snapshots-panel')).toBeInTheDocument();
  });
});
