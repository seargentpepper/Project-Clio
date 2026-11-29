import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetDocument, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { SplitEditorPane } from '../components/shell/SplitEditorPane';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

function makeDoc(relPath: string, body: string): SheetDocument {
  const fileName = relPath.split('/').pop() ?? relPath;
  return {
    summary: {
      rel_path: relPath,
      folder_rel_path: '',
      file_name: fileName,
      title: fileName,
      excerpt: body,
      word_count: 2,
      char_count: body.length,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    body_markdown: body,
    disk_hash: `hash-${relPath}`,
    read_only: false,
  };
}

const SNAPSHOT: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 2, total_sheet_count: 2 },
  sheets: [makeDoc('cap-1.md', '# Cap 1').summary, makeDoc('notas.md', '# Notas').summary],
};

describe('T-411 SplitEditorPane editable secondary pane and orientation toggle', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useWorkbenchViewStore.getState().reset();
    useWorkspaceStore.setState({ snapshot: SNAPSHOT });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens secondary sheet, toggles vertical/horizontal orientation, and flushes on close', async () => {
    vi.spyOn(clioBridge, 'readSheet').mockResolvedValue({
      status: 'ok',
      data: makeDoc('notas.md', '# Notas de personajes'),
    });
    const saveSpy = vi.spyOn(clioBridge, 'saveSheet').mockResolvedValue({
      status: 'ok',
      data: {
        outcome: 'saved',
        new_hash: 'h2',
        summary: makeDoc('notas.md', '# Notas editadas').summary,
        snapshot: SNAPSHOT,
        conflict_rel_path: null,
      },
    });

    await useWorkbenchViewStore.getState().toggleSplitView();
    await useWorkbenchViewStore.getState().openSecondarySheet('notas.md');

    render(<SplitEditorPane />);

    expect(screen.getByTestId('split-editor-pane')).toBeInTheDocument();
    expect(useWorkbenchViewStore.getState().splitOrientation).toBe('vertical');

    fireEvent.click(screen.getByTestId('split-orientation-toggle'));
    expect(useWorkbenchViewStore.getState().splitOrientation).toBe('horizontal');

    useWorkbenchViewStore.getState().updateSecondaryDraft('# Notas editadas');
    fireEvent.click(screen.getByTestId('close-split-view-btn'));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith('notas.md', '# Notas editadas', 'hash-notas.md');
      expect(useWorkbenchViewStore.getState().splitViewOpen).toBe(false);
    });
  });
});
