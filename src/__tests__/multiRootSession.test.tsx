import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clioBridge,
  type MountedWorkspaceSnapshot,
  type SessionRootsPayload,
} from '../bridge/clioBridge';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { LibrarySidebar } from '../components/shell/LibrarySidebar';
import { SheetListPane } from '../components/shell/SheetListPane';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

function makeMountedSnapshot(rootId: string, rootPath: string, rootName: string, sheetName = 'inicio.md'): MountedWorkspaceSnapshot {
  const relPath = `root::${rootId}::${sheetName}`;
  const folderRel = `root::${rootId}::`;
  return {
    root_id: rootId,
    root_path: rootPath,
    root_name: rootName,
    tree: {
      rel_path: folderRel,
      name: rootName,
      children: [],
      sheet_count: 1,
      total_sheet_count: 1,
      loaded: true,
    },
    sheets: [
      {
        rel_path: relPath,
        folder_rel_path: folderRel,
        file_name: sheetName,
        title: `${rootName} — ${sheetName}`,
        excerpt: `Contenido de ${rootName}`,
        word_count: 12,
        char_count: 64,
        modified_ms: Date.now(),
        metadata: { keywords: [] },
        frontmatter_malformed: false,
        is_cloud_placeholder: false,
      },
    ],
  };
}

describe('Stage 8 — Clean Session Start & Multi-Root Session', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().reset();
    useAppStore.getState().setBookshelfOpen(false);
    useAppStore.setState({
      hydrated: false,
      recentWorkspaces: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useWorkspaceStore.getState().reset();
    useAppStore.getState().setBookshelfOpen(false);
  });

  it('app_bootstrap_starts_clean_without_auto_mounting_last_workspace', async () => {
    const openSpy = vi.spyOn(clioBridge, 'openWorkspace');
    vi.spyOn(clioBridge, 'bootstrap').mockResolvedValue({
      status: 'ok',
      data: {
        platform: 'windows',
        app_version: '0.1.0',
        available_languages: [
          { code: 'en', native_name: 'English' },
          { code: 'es', native_name: 'Español' },
        ],
        recovered_from_corrupt_config: false,
        settings: {
          schema_version: 1,
          theme: 'light',
          ui_language: 'es',
          layout: {
            library_open: true,
            sheet_list_open: true,
            inspector_open: false,
            concentration_mode: false,
            previous_panels: null,
            library_width: 240,
            sheet_list_width: 272,
          },
          last_workspace_path: '/Books/Novela',
          recent_workspaces: ['/Books/Novela', '/Notes/Ideas'],
          editor: {
            page_width: 'regular',
            typewriter_mode: false,
            focus_mode: 'off',
            smart_typography: true,
            vim_mode: false,
          },
          ui_zoom_pct: 100,
          editor_zoom_pct: 100,
          spell_language: null,
          backup_enabled_workspaces: [],
          hide_empty_folders: false,
        },
      },
    });

    await useAppStore.getState().hydrateFromBootstrap();

    expect(openSpy).not.toHaveBeenCalled();
    expect(useWorkspaceStore.getState().snapshot).toBeNull();
    expect(useAppStore.getState().recentWorkspaces).toEqual(['/Books/Novela', '/Notes/Ideas']);
  });

  it('remove_recent_workspace_persists_without_deleting_files', async () => {
    useAppStore.setState({
      recentWorkspaces: ['/Books/Novela', '/Notes/Ideas'],
    });
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    const trashSpy = vi.spyOn(clioBridge, 'trashItem');

    const appState = useAppStore.getState() as unknown as {
      removeRecentWorkspace?: (path: string) => Promise<void>;
    };
    expect(typeof appState.removeRecentWorkspace).toBe('function');
    await appState.removeRecentWorkspace!('/Notes/Ideas');

    expect(useAppStore.getState().recentWorkspaces).toEqual(['/Books/Novela']);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recent_workspaces: ['/Books/Novela'],
      }),
    );
    expect(trashSpy).not.toHaveBeenCalled();
  });

  it('mount_folder_adds_second_root_detects_overlap_and_handles_missing_recent_folder', async () => {
    const rootA = makeMountedSnapshot('r-novela', '/Books/Novela', 'Novela');
    const rootB = makeMountedSnapshot('r-notas', '/Notes/Ideas', 'Ideas');
    useAppStore.setState({ recentWorkspaces: ['/Missing/Folder'] });

    const mountSpy = vi
      .spyOn(clioBridge, 'mountFolder')
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootA.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootA], active_root_id: rootA.root_id },
        },
      })
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootB.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootA, rootB], active_root_id: rootB.root_id },
        },
      })
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootA.root_id,
          status: 'overlaps_existing',
          conflict_root_name: 'Novela',
          session: { roots: [rootA, rootB], active_root_id: rootA.root_id },
        },
      })
      .mockResolvedValueOnce({
        status: 'error',
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io',
          message: 'Workspace directory not found',
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      });
    const infoSpy = vi.spyOn(toast, 'info').mockImplementation(() => '');
    const errorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    const wsExtended = useWorkspaceStore.getState() as unknown as {
      mountFolder?: (rootPath: string) => Promise<boolean>;
      mountedRoots?: MountedWorkspaceSnapshot[];
    };
    expect(typeof wsExtended.mountFolder).toBe('function');

    await wsExtended.mountFolder!('/Books/Novela');
    await wsExtended.mountFolder!('/Notes/Ideas');

    const stateAfterTwo = useWorkspaceStore.getState() as unknown as {
      mountedRoots: MountedWorkspaceSnapshot[];
    };
    expect(stateAfterTwo.mountedRoots).toHaveLength(2);
    expect(useWorkspaceStore.getState().snapshot?.sheets).toHaveLength(2);

    // Overlap does not duplicate mounted roots
    await wsExtended.mountFolder!('/Books/Novela/Cap1');
    expect(
      (useWorkspaceStore.getState() as unknown as { mountedRoots: MountedWorkspaceSnapshot[] })
        .mountedRoots,
    ).toHaveLength(2);
    expect(infoSpy).toHaveBeenCalled();

    // Missing recent folder offers actionable removal toast
    await wsExtended.mountFolder!('/Missing/Folder');
    expect(mountSpy).toHaveBeenCalledTimes(4);
    expect(errorSpy).toHaveBeenCalled();
    const errorCall = errorSpy.mock.calls.at(-1)?.[1] as unknown as {
      action?: { onClick: () => void };
    };
    expect(typeof errorCall?.action?.onClick).toBe('function');
    errorCall.action!.onClick();
    expect(useAppStore.getState().recentWorkspaces).not.toContain('/Missing/Folder');
  });

  it('unmount_flushes_pending_edits_and_aborts_if_save_fails_preserving_yaml_on_disk', async () => {
    const rootA = makeMountedSnapshot('r-novela', '/Books/Novela', 'Novela', 'cap1.md');
    const rootB = makeMountedSnapshot('r-notas', '/Notes/Ideas', 'Ideas', 'nota.md');
    const sessionTwo: SessionRootsPayload = {
      roots: [rootA, rootB],
      active_root_id: rootA.root_id,
    };

    vi.spyOn(clioBridge, 'readSheet').mockResolvedValue({
      status: 'ok',
      data: {
        summary: rootA.sheets[0],
        body_markdown: '# Capítulo 1\n\nOriginal',
        disk_hash: 'hash-1',
        read_only: false,
      },
    });
    vi.spyOn(clioBridge, 'mountFolder').mockResolvedValue({
      status: 'ok',
      data: {
        root_id: rootB.root_id,
        status: 'mounted',
        conflict_root_name: null,
        session: sessionTwo,
      },
    });

    const wsExtended = useWorkspaceStore.getState() as unknown as {
      mountFolder?: (rootPath: string) => Promise<boolean>;
      unmountFolder?: (rootId: string) => Promise<boolean>;
      mountedRoots?: MountedWorkspaceSnapshot[];
    };
    expect(typeof wsExtended.mountFolder).toBe('function');
    expect(typeof wsExtended.unmountFolder).toBe('function');

    await wsExtended.mountFolder!('/Notes/Ideas');
    await useWorkspaceStore.getState().selectSheet(rootA.sheets[0].rel_path);
    useEditorStore.getState().updateDraft('# Capítulo 1\n\nTexto sin perder');

    // Case 1: Save fails -> unmount MUST abort and preserve dirty draft
    const callOrder: string[] = [];
    const saveSpy = vi.spyOn(clioBridge, 'saveSheet').mockImplementationOnce(async () => {
      callOrder.push('save_failed');
      return {
        status: 'error',
        error: {
          code: 'IO_ATOMIC_WRITE_FAILED',
          category: 'io',
          message: 'Disk full',
          user_key: 'Failed persisting changes safely',
          recoverable: true,
        },
      };
    });
    const unmountSpy = vi.spyOn(clioBridge, 'unmountFolder').mockImplementation(async (rootId) => {
      callOrder.push(`unmount:${rootId}`);
      return {
        status: 'ok',
        data: { roots: [rootB], active_root_id: rootB.root_id },
      };
    });

    const aborted = await wsExtended.unmountFolder!(rootA.root_id);
    expect(aborted).toBe(false);
    expect(unmountSpy).not.toHaveBeenCalled();
    expect(useEditorStore.getState().isDirty).toBe(true);
    expect(useEditorStore.getState().bodyMarkdown).toContain('Texto sin perder');
    expect(
      (useWorkspaceStore.getState() as unknown as { mountedRoots: MountedWorkspaceSnapshot[] })
        .mountedRoots,
    ).toHaveLength(2);

    // Case 2: Save succeeds -> flush runs strictly BEFORE unmount
    saveSpy.mockImplementationOnce(async () => {
      callOrder.push('save_ok');
      return {
        status: 'ok',
        data: {
          outcome: 'saved',
          new_hash: 'hash-2',
          summary: rootA.sheets[0],
          snapshot: {
            root_path: rootA.root_path,
            root_name: rootA.root_name,
            tree: rootA.tree,
            sheets: rootA.sheets,
          },
          conflict_rel_path: null,
        },
      };
    });

    const released = await wsExtended.unmountFolder!(rootA.root_id);
    expect(released).toBe(true);
    expect(callOrder).toEqual(['save_failed', 'save_ok', `unmount:${rootA.root_id}`]);
    expect(
      (useWorkspaceStore.getState() as unknown as { mountedRoots: MountedWorkspaceSnapshot[] })
        .mountedRoots.map((r) => r.root_id),
    ).toEqual([rootB.root_id]);
  });

  it('ui_mounts_two_directories_simultaneously_in_left_sidebar', async () => {
    const rootA = makeMountedSnapshot('r-novela', '/Books/Novela', 'Novela', 'cap1.md');
    rootA.tree.children = [
      {
        rel_path: 'root::r-novela::Acto 1',
        name: 'Acto 1',
        children: [],
        sheet_count: 2,
        total_sheet_count: 2,
        loaded: false,
      },
    ];
    rootA.tree.total_sheet_count = 3;

    const rootB = makeMountedSnapshot('r-notas', '/Notes/Ideas', 'Ideas', 'nota.md');
    rootB.tree.children = [
      {
        rel_path: 'root::r-notas::Personajes',
        name: 'Personajes',
        children: [],
        sheet_count: 1,
        total_sheet_count: 1,
        loaded: false,
      },
    ];
    rootB.tree.total_sheet_count = 2;

    vi.spyOn(clioBridge, 'readSheet').mockResolvedValue({
      status: 'ok',
      data: {
        summary: rootA.sheets[0],
        body_markdown: '# Cap 1',
        disk_hash: 'h1',
        read_only: false,
      },
    });
    vi.spyOn(clioBridge, 'mountFolder')
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootA.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootA], active_root_id: rootA.root_id },
        },
      })
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootB.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootA, rootB], active_root_id: rootB.root_id },
        },
      });
    vi.spyOn(clioBridge, 'unmountFolder').mockResolvedValueOnce({
      status: 'ok',
      data: { roots: [rootB], active_root_id: rootB.root_id },
    });

    await useWorkspaceStore.getState().mountFolder('/Books/Novela');
    await useWorkspaceStore.getState().mountFolder('/Notes/Ideas');

    render(<LibrarySidebar />);

    expect(screen.getByTestId('sidebar-mount-folder-btn')).toBeInTheDocument();
    expect(screen.getByTestId(`root-section-${rootA.root_id}`)).toBeInTheDocument();
    expect(screen.getByTestId(`root-section-${rootB.root_id}`)).toBeInTheDocument();
    expect(screen.getByTestId('folder-node-root::r-novela::Acto 1')).toBeInTheDocument();
    expect(screen.getByTestId('folder-node-root::r-notas::Personajes')).toBeInTheDocument();

    // Release Novela from session via its unmount button in sidebar
    fireEvent.click(screen.getByTestId(`unmount-root-btn-${rootA.root_id}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`root-section-${rootA.root_id}`)).not.toBeInTheDocument();
    });
    expect(screen.getByTestId(`root-section-${rootB.root_id}`)).toBeInTheDocument();
    expect(screen.getByTestId('folder-node-root::r-notas::Personajes')).toBeInTheDocument();
  });

  it('unified_all_sheets_view_isolates_homonymous_files_and_shows_root_origin_badges', async () => {
    const rootNovela = makeMountedSnapshot('r-novela', '/Books/Novela', 'Novela', 'inicio.md');
    rootNovela.sheets.push({
      rel_path: 'root::r-novela::Acto 1/escena.md',
      folder_rel_path: 'root::r-novela::Acto 1',
      file_name: 'escena.md',
      title: 'Escena del Acto 1',
      excerpt: 'Subcarpeta en Novela',
      word_count: 15,
      char_count: 80,
      modified_ms: Date.now(),
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    });
    rootNovela.tree.total_sheet_count = 2;

    const rootNotas = makeMountedSnapshot('r-notas', '/Notes/Notas', 'Notas', 'inicio.md');

    const readSpy = vi.spyOn(clioBridge, 'readSheet').mockImplementation(async (relPath) => {
      const target =
        [...rootNovela.sheets, ...rootNotas.sheets].find((s) => s.rel_path === relPath) ??
        rootNovela.sheets[0];
      return {
        status: 'ok',
        data: {
          summary: target,
          body_markdown: `# ${target.title}\n\nCuerpo aislado de ${relPath}`,
          disk_hash: `hash-${relPath}`,
          read_only: false,
        },
      };
    });

    vi.spyOn(clioBridge, 'mountFolder')
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootNovela.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootNovela], active_root_id: rootNovela.root_id },
        },
      })
      .mockResolvedValueOnce({
        status: 'ok',
        data: {
          root_id: rootNotas.root_id,
          status: 'mounted',
          conflict_root_name: null,
          session: { roots: [rootNovela, rootNotas], active_root_id: rootNotas.root_id },
        },
      });

    await useWorkspaceStore.getState().mountFolder('/Books/Novela');
    await useWorkspaceStore.getState().mountFolder('/Notes/Notas');
    useWorkspaceStore.getState().selectFolder(null);

    const listView = render(<SheetListPane />);
    expect(screen.getByTestId('sheet-card-root::r-novela::inicio.md')).toBeInTheDocument();
    expect(screen.getByTestId('sheet-card-root::r-notas::inicio.md')).toBeInTheDocument();
    expect(screen.getByTestId('sheet-origin-badge-root::r-novela::inicio.md')).toHaveTextContent(
      /^Novela$/,
    );
    expect(
      screen.getByTestId('sheet-origin-badge-root::r-novela::Acto 1/escena.md'),
    ).toHaveTextContent('Novela / Acto 1');
    expect(screen.getByTestId('sheet-origin-badge-root::r-notas::inicio.md')).toHaveTextContent(
      /^Notas$/,
    );

    // Clicking each homonymous inicio.md targets its isolated scoped path
    fireEvent.click(screen.getByTestId('sheet-card-root::r-notas::inicio.md'));
    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith('root::r-notas::inicio.md');
    });
    fireEvent.click(screen.getByTestId('sheet-card-root::r-novela::inicio.md'));
    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith('root::r-novela::inicio.md');
    });

    listView.unmount();

    render(<CorkboardView />);
    expect(screen.getByTestId('corkboard-origin-badge-root::r-novela::inicio.md')).toHaveTextContent(
      /^Novela$/,
    );
    expect(screen.getByTestId('corkboard-origin-badge-root::r-notas::inicio.md')).toHaveTextContent(
      /^Notas$/,
    );
  });
});
