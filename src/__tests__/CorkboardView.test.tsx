import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetSummary, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Novela',
  tree: {
    rel_path: '',
    name: 'Novela',
    children: [{ rel_path: 'Acto-1', name: 'Acto-1', children: [], sheet_count: 2, total_sheet_count: 2 }],
    sheet_count: 0,
    total_sheet_count: 2,
  },
  sheets: [
    {
      rel_path: 'Acto-1/escena-1.md',
      folder_rel_path: 'Acto-1',
      file_name: 'escena-1.md',
      title: 'Escena 1',
      excerpt: 'Inicio',
      word_count: 350,
      char_count: 1600,
      modified_ms: 1000,
      metadata: { keywords: [], status: 'draft', synopsis: 'Sinopsis inicial' },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Acto-1/escena-2.md',
      folder_rel_path: 'Acto-1',
      file_name: 'escena-2.md',
      title: 'Escena 2',
      excerpt: 'Nudo',
      word_count: 500,
      char_count: 2300,
      modified_ms: 2000,
      metadata: { keywords: [], status: 'revision' },
      frontmatter_malformed: true,
      is_cloud_placeholder: false,
    },
  ],
};

describe('T-410 CorkboardView cards, live synopsis sync, and malformed YAML read-only', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkbenchViewStore.getState().reset();
    useWorkspaceStore.setState({
      snapshot: SNAPSHOT,
      selectedFolderRelPath: 'Acto-1',
    });
  });

  it('renders cards in center grid, saves edited synopsis to YAML, and protects malformed YAML cards', async () => {
    const metaSpy = vi.spyOn(clioBridge, 'updateSheetMeta').mockResolvedValue({
      status: 'ok',
      data: { snapshot: SNAPSHOT, summary: SNAPSHOT.sheets[0], new_hash: 'h-new' },
    });

    render(<CorkboardView />);

    expect(screen.getByTestId('corkboard-card-Acto-1/escena-1.md')).toBeInTheDocument();
    expect(screen.getByTestId('corkboard-card-Acto-1/escena-2.md')).toBeInTheDocument();
    expect(screen.queryByTestId('corkboard-synopsis-Acto-1/escena-2.md')).not.toBeInTheDocument();

    const textarea = screen.getByTestId('corkboard-synopsis-Acto-1/escena-1.md');
    fireEvent.change(textarea, { target: { value: 'Sinopsis actualizada desde corcho' } });
    fireEvent.blur(textarea);

    await waitFor(() => {
      expect(metaSpy).toHaveBeenCalledWith('Acto-1/escena-1.md', {
        synopsis: 'Sinopsis actualizada desde corcho',
        clear_synopsis: false,
      });
    });

    metaSpy.mockRestore();
  });

  it('corkboard_defaults_to_direct_sheets_and_toggles_subfolders_for_42_sample', async () => {
    const makeSheet = (relPath: string, folderRel: string, title: string): SheetSummary => ({
      rel_path: relPath,
      folder_rel_path: folderRel,
      file_name: relPath.split('/').pop() ?? relPath,
      title,
      excerpt: '',
      word_count: 100,
      char_count: 500,
      modified_ms: 1000,
      metadata: { keywords: [], status: 'draft' },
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
      root_name: 'Novela',
      tree: {
        rel_path: '',
        name: 'Novela',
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

    render(<CorkboardView />);

    expect(screen.getAllByTestId(/^corkboard-card-/)).toHaveLength(6);

    fireEvent.click(screen.getByTestId('include-subfolders-toggle'));

    await waitFor(() => {
      expect(loadSpy).toHaveBeenCalledWith('Scrivener', true);
      expect(screen.getAllByTestId(/^corkboard-card-/)).toHaveLength(42);
    });

    expect(
      screen.getByTestId('corkboard-origin-badge-Scrivener/Parte 1/p1-1.md'),
    ).toHaveTextContent('Parte 1');
    loadSpy.mockRestore();
  });
});
