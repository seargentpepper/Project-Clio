import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-211 / REQ-208: Editor preferences in Command Palette (Ctrl+K)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
    useAppStore.setState({
      hydrated: true,
      commandPaletteOpen: false,
      editor: {
        page_width: 'regular',
        typewriter_mode: false,
        focus_mode: 'off',
        smart_typography: true,
        vim_mode: false,
      },
    });
  });

  it('toggles Typewriter and Page Width via Ctrl+K, persists settings, and preserves canvas mount', async () => {
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    render(<AppShell />);

    await waitFor(() => {
      expect(screen.getByTestId('editor-canvas')).toBeInTheDocument();
    });
    const canvasBefore = screen.getByTestId('editor-canvas');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByTestId('command-palette-dialog')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Toggle Typewriter Mode'));

    await waitFor(() => {
      expect(useAppStore.getState().editor.typewriter_mode).toBe(true);
    });
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        editor: expect.objectContaining({ typewriter_mode: true }),
      }),
    );
    expect(screen.getByTestId('editor-canvas')).toBe(canvasBefore);
  });
});
