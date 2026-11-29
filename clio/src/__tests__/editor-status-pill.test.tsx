import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorStage } from '../components/shell/EditorStage';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-210 / REQ-209: Live word count and save status pill', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
  });

  it('displays tabular live word count and transitions saved/saving/error states', async () => {
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    render(<EditorStage />);

    await waitFor(() => {
      expect(screen.getByTestId('editor-status-pill')).toBeInTheDocument();
    });

    const pill = screen.getByTestId('editor-status-pill');
    expect(pill).toHaveAttribute('data-save-status', 'saved');

    act(() => {
      useEditorStore.getState().updateDraft('Uno dos tres cuatro cinco');
    });
    expect(screen.getByTestId('editor-word-count')).toHaveTextContent('5');

    act(() => {
      useEditorStore.setState({ saveStatus: 'saving' });
    });
    expect(screen.getByTestId('editor-status-pill')).toHaveAttribute('data-save-status', 'saving');

    act(() => {
      useEditorStore.setState({ saveStatus: 'error' });
    });
    expect(screen.getByTestId('editor-status-pill')).toHaveAttribute('data-save-status', 'error');
  });
});
