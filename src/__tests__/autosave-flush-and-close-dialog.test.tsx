import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-212 / REQ-210: Autosave flush (Ctrl+S / blur) and Unsaved Close Dialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
    useAppStore.setState({ hydrated: true, platform: 'windows' });
  });

  it('flushes immediately on Ctrl+S and opens confirmation dialog when closing with unsaved edits', async () => {
    const saveSpy = vi.spyOn(clioBridge, 'saveSheet');
    const destroySpy = vi.spyOn(clioBridge, 'destroyWindow').mockResolvedValue();
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    render(<AppShell />);

    await waitFor(() => {
      expect(screen.getByTestId('editor-canvas')).toBeInTheDocument();
    });

    act(() => {
      useEditorStore.getState().updateDraft('# Arrival\n\nEdited before Ctrl+S.');
    });

    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(useEditorStore.getState().isDirty).toBe(false);
    });

    // Make dirty again and click close button
    act(() => {
      useEditorStore.getState().updateDraft('# Arrival\n\nUnsaved before close.');
    });

    fireEvent.click(screen.getByTestId('win-btn-close'));
    await waitFor(() => {
      expect(screen.getByTestId('unsaved-close-dialog')).toBeInTheDocument();
    });
    expect(destroySpy).not.toHaveBeenCalled();

    // Save & Close
    fireEvent.click(screen.getByTestId('unsaved-save-and-close-btn'));
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(2);
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });
  });
});
