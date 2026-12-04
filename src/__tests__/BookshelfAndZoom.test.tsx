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
    await useAppStore.getState().setLocale('en');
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

  it('titlebar_and_sidebar_place_bookshelf_on_left_and_keep_accessible_when_collapsed', async () => {
    const view = render(<AppShell />);

    const leftControls = screen.getByTestId('titlebar-left-controls');
    const rightControls = screen.getByTestId('titlebar-right-controls');
    const bookshelfBtn = screen.getByTestId('titlebar-bookshelf-btn');

    expect(leftControls.contains(bookshelfBtn)).toBe(true);
    expect(rightControls.contains(bookshelfBtn)).toBe(false);

    // Sidebar header exposes left Bookshelf access
    const sidebarBtn = screen.getByTestId('sidebar-bookshelf-btn');
    fireEvent.click(sidebarBtn);
    await waitFor(() => {
      expect(screen.getByTestId('bookshelf-overlay')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('bookshelf-close-btn'));

    // Collapsing library keeps TitleBar left Bookshelf button accessible; empty EditorStage also exposes Bookshelf
    useAppStore.setState((s) => ({
      layout: { ...s.layout, library_open: false },
    }));
    useWorkspaceStore.getState().reset();
    view.rerender(<AppShell />);

    expect(screen.getByTestId('titlebar-left-controls').contains(screen.getByTestId('titlebar-bookshelf-btn'))).toBe(true);
    const emptyBookshelfBtn = screen.getByTestId('empty-state-bookshelf-btn');
    fireEvent.click(emptyBookshelfBtn);
    await waitFor(() => {
      expect(screen.getByTestId('bookshelf-overlay')).toBeInTheDocument();
    });
  });

  it('bookshelf_renders_explanatory_copy_session_vs_recent_groups_and_localized_actions', async () => {
    await useAppStore.getState().setLocale('es');
    await useWorkspaceStore.getState().openWorkspace('/Demo/Novela');
    useAppStore.setState({
      recentWorkspaces: ['/Demo/Novela', '/Demo/Ideas'],
    });

    render(<AppShell />);
    fireEvent.click(screen.getByTestId('titlebar-bookshelf-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('bookshelf-subtitle')).toBeInTheDocument();
      expect(screen.getByTestId('bookshelf-section-session')).toBeInTheDocument();
      expect(screen.getByTestId('bookshelf-section-recent')).toBeInTheDocument();
    });

    const subtitle = screen.getByTestId('bookshelf-subtitle');
    expect(subtitle.textContent).not.toMatch(/Sessions start clean/i);

    const sessionSection = screen.getByTestId('bookshelf-section-session');
    const recentSection = screen.getByTestId('bookshelf-section-recent');
    expect(sessionSection).toHaveTextContent('Novela');
    expect(recentSection).toHaveTextContent('Ideas');

    expect(screen.getByTestId('bookshelf-unmount-btn-Novela')).toHaveTextContent('Soltar de la sesión');
    expect(screen.getByTestId('bookshelf-mount-btn-Ideas')).toHaveTextContent('Añadir a esta sesión');
    expect(screen.getByTestId('bookshelf-open-solo-btn-Ideas')).toHaveTextContent('Abrir en solitario');
    expect(screen.getByTestId('bookshelf-remove-recent-btn-Ideas')).toHaveTextContent('Quitar del historial');
  });

  it('bookshelf_removes_recent_entry_without_deleting_files_and_guards_mounted_roots', async () => {
    await useAppStore.getState().setLocale('es');
    await useWorkspaceStore.getState().openWorkspace('/Demo/Novela');
    useAppStore.setState({
      recentWorkspaces: ['/Demo/Novela', '/Demo/Ideas'],
    });
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    const trashSpy = vi.spyOn(clioBridge, 'trashItem');

    render(<AppShell />);
    fireEvent.click(screen.getByTestId('titlebar-bookshelf-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('bookshelf-remove-recent-btn-Ideas')).toBeInTheDocument();
    });

    // Mounted folder must show Release from session rather than Remove from history
    expect(screen.queryByTestId('bookshelf-remove-recent-btn-Novela')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('bookshelf-remove-recent-btn-Ideas'));
    await waitFor(() => {
      expect(screen.queryByTestId('bookshelf-card-Ideas')).not.toBeInTheDocument();
    });

    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recent_workspaces: ['/Demo/Novela'],
      }),
    );
    expect(trashSpy).not.toHaveBeenCalled();
  });
});
