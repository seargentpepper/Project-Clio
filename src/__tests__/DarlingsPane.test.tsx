import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { DarlingsPane } from '../components/shell/DarlingsPane';
import { registerEditorActions } from '../editor/editorActions';
import { useInspectorStore } from '../store/inspectorStore';

describe('T-412 DarlingsPane side panel: insert at cursor and explicit delete', () => {
  beforeEach(() => {
    useInspectorStore.getState().reset();
  });

  afterEach(() => {
    registerEditorActions(null);
    vi.restoreAllMocks();
  });

  it('lists stashed darlings, inserts at cursor without deleting, and deletes explicitly', async () => {
    const entry = {
      id: 'd-1',
      source_rel_path: 'cap-2.md',
      markdown: 'Una frase brillante para otro capítulo.',
      created_at_utc: '2026-11-29T12:00:00Z',
    };
    vi.spyOn(clioBridge, 'listDarlings').mockResolvedValue({
      status: 'ok',
      data: { entries: [entry], recovered_from_corruption: false },
    });
    const deleteSpy = vi.spyOn(clioBridge, 'deleteDarling').mockResolvedValue({
      status: 'ok',
      data: { entries: [], recovered_from_corruption: false },
    });

    const insertSpy = vi.fn().mockReturnValue(true);
    registerEditorActions({
      jumpToOffset: () => {},
      extractSelection: () => null,
      insertAtCursor: insertSpy,
    });

    render(<DarlingsPane />);

    await waitFor(() => {
      expect(screen.getByTestId('darling-card-d-1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('darling-insert-btn-d-1'));
    expect(insertSpy).toHaveBeenCalledWith('Una frase brillante para otro capítulo.');
    // Still kept in Darlings after insert
    expect(useInspectorStore.getState().darlings).toHaveLength(1);

    fireEvent.click(screen.getByTestId('darling-delete-btn-d-1'));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('d-1');
      expect(useInspectorStore.getState().darlings).toHaveLength(0);
    });
  });
});
