import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { generateDeterministicCover } from '../lib/coverGenerator';
import { useAppStore } from '../store/appStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('BookshelfOverlay, Deterministic Covers, Backups & Independent Zoom (Stage 6 / REQ-604..609)', () => {
  beforeEach(async () => {
    useAppStore.getState().setBookshelfOpen(false);
    await useAppStore.getState().hydrateFromBootstrap();
    await useAppStore.getState().resetEditorZoom();
    await useAppStore.getState().resetUiZoom();
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAppStore.getState().setBookshelfOpen(false);
  });

  it('generates deterministic covers, opens Bookshelf from TitleBar, and triggers manual backup', async () => {
    const c1 = generateDeterministicCover('Silencio Marino');
    const c2 = generateDeterministicCover('Silencio Marino');
    expect(c1).toEqual(c2);

    const backupSpy = vi.spyOn(clioBridge, 'backupCreateNow').mockResolvedValue({
      status: 'ok',
      data: {
        archive_path: '/Demo/Manuscript/.clio/backups/clio-backup-2026-11-29.zip',
        file_name: 'clio-backup-2026-11-29.zip',
        files_included: 3,
        missed_files: [],
        pruned_count: 0,
      },
    });

    render(<AppShell />);

    fireEvent.click(screen.getByTestId('titlebar-bookshelf-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('bookshelf-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('bookshelf-card-Manuscript')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('bookshelf-backup-btn'));
    await waitFor(() => {
      expect(backupSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByTestId('bookshelf-close-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('bookshelf-overlay')).not.toBeInTheDocument();
    });
  });

  it('scales editor zoom independently via Ctrl++ / Ctrl+- / Ctrl+0 without changing UI zoom', async () => {
    render(<AppShell />);

    expect(useAppStore.getState().editorZoomPct).toBe(100);
    expect(useAppStore.getState().uiZoomPct).toBe(100);

    fireEvent.keyDown(window, { key: '=', code: 'Equal', ctrlKey: true });
    await waitFor(() => {
      expect(useAppStore.getState().editorZoomPct).toBe(110);
      expect(useAppStore.getState().uiZoomPct).toBe(100);
      expect(document.documentElement.dataset.editorZoom).toBe('110');
    });

    fireEvent.keyDown(window, { key: '-', code: 'Minus', ctrlKey: true });
    await waitFor(() => {
      expect(useAppStore.getState().editorZoomPct).toBe(100);
    });

    await useAppStore.getState().adjustUiZoom(15);
    expect(useAppStore.getState().uiZoomPct).toBe(115);
    expect(useAppStore.getState().editorZoomPct).toBe(100);

    fireEvent.keyDown(window, { key: '0', code: 'Digit0', ctrlKey: true });
    await waitFor(() => {
      expect(useAppStore.getState().editorZoomPct).toBe(100);
      expect(useAppStore.getState().uiZoomPct).toBe(115);
    });
  });
});
