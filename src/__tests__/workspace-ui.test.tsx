import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { LibrarySidebar } from '../components/shell/LibrarySidebar';
import { useAppStore } from '../store/appStore';
import { useWorkspaceStore } from '../store/workspaceStore';

const MOCK_SNAPSHOT: WorkspaceSnapshot = {
  root_path: 'C:\\Manuscripts\\Novela',
  root_name: 'Novela',
  tree: {
    rel_path: '',
    name: 'Novela',
    sheet_count: 0,
    total_sheet_count: 2,
    children: [
      {
        rel_path: 'Acto 1',
        name: 'Acto 1',
        sheet_count: 2,
        total_sheet_count: 2,
        children: [],
      },
    ],
  },
  sheets: [
    {
      rel_path: 'Acto 1/escena-1.md',
      folder_rel_path: 'Acto 1',
      file_name: 'escena-1.md',
      title: 'Llegada a la estación',
      excerpt: 'La lluvia golpeaba las ventanas del vagón silencioso.',
      word_count: 420,
      char_count: 2540,
      modified_ms: Date.now(),
      metadata: {
        goal: 1000,
        keywords: ['acto-1', 'borrador'],
        status: 'draft',
      },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    {
      rel_path: 'Acto 1/escena-2.md',
      folder_rel_path: 'Acto 1',
      file_name: 'escena-2.md',
      title: 'El andén vacío',
      excerpt: 'Nadie esperaba bajo las farolas amarillas.',
      word_count: 310,
      char_count: 1890,
      modified_ms: Date.now(),
      metadata: {},
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
  ],
};

describe('Stage 1 Workspace Live UI (T-114)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useWorkspaceStore.getState().reset();
    useAppStore.setState({
      hydrated: true,
      platform: 'windows',
      theme: 'light',
      locale: 'en',
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: true,
        concentration_mode: false,
        previous_panels: null,
      },
    });
  });

  it('renders nested folders, sheet cards, live sheet preview and inspector metrics', async () => {
    vi.spyOn(clioBridge, 'pickWorkspaceFolder').mockResolvedValue(MOCK_SNAPSHOT.root_path);
    vi.spyOn(clioBridge, 'openWorkspace').mockResolvedValue({
      status: 'ok',
      data: MOCK_SNAPSHOT,
    });
    vi.spyOn(clioBridge, 'readSheetPreview').mockResolvedValue({
      status: 'ok',
      data: {
        summary: MOCK_SNAPSHOT.sheets[0],
        body_markdown: '# Llegada a la estación\n\nCuerpo limpio sin cabecera YAML.',
      },
    });
    vi.spyOn(clioBridge, 'readSheet').mockResolvedValue({
      status: 'ok',
      data: {
        summary: MOCK_SNAPSHOT.sheets[0],
        body_markdown: '# Llegada a la estación\n\nCuerpo limpio sin cabecera YAML.',
        disk_hash: 'mock-hash-stage1',
        read_only: false,
      },
    });

    render(<AppShell />);

    // Open folder from empty state
    const openBtn = screen.getByTestId('open-folder-btn');
    fireEvent.click(openBtn);

    // Assertion 1: Folder tree and sheet cards with excerpt & word count render
    await waitFor(() => {
      expect(screen.getByTestId('folder-node-Acto 1')).toBeInTheDocument();
      expect(screen.getByTestId('sheet-card-Acto 1/escena-1.md')).toBeInTheDocument();
    });
    expect(
      screen.getByText('La lluvia golpeaba las ventanas del vagón silencioso.'),
    ).toBeInTheDocument();

    // Assertion 2: Clicking sheet displays clean body in EditorStage and metrics in InspectorDrawer
    fireEvent.click(screen.getByTestId('sheet-card-Acto 1/escena-1.md'));
    await waitFor(() => {
      expect(screen.getByTestId('editor-stage')).toHaveTextContent(
        'Cuerpo limpio sin cabecera YAML.',
      );
    });
    expect(screen.getByTestId('inspector-drawer')).toHaveTextContent('420');
    expect(screen.getByTestId('inspector-drawer')).toHaveTextContent('1,000');
  });

  it('recovers silently to Open Folder state when last_workspace_path no longer exists', async () => {
    vi.spyOn(clioBridge, 'openWorkspace').mockResolvedValue({
      status: 'error',
      error: {
        code: 'IO_NOT_FOUND',
        category: 'io',
        message: 'Directory missing',
        user_key: 'Requested file or folder was not found',
        recoverable: true,
      },
    });

    await useWorkspaceStore.getState().restoreLastWorkspace('C:\\Deleted\\Folder');

    render(<AppShell />);
    expect(useWorkspaceStore.getState().snapshot).toBeNull();
    expect(screen.getByTestId('open-folder-btn')).toBeInTheDocument();
  });

  it('open_workspace_skips_auto_backup_on_unregistered_folder_and_offers_opt_in_toast', async () => {
    const folderPath = 'C:\\Users\\Demo\\Downloads';
    const snapshot: WorkspaceSnapshot = {
      ...MOCK_SNAPSHOT,
      root_path: folderPath,
      root_name: 'Downloads',
      sheets: [],
      tree: {
        rel_path: '',
        name: 'Downloads',
        children: [],
        sheet_count: 0,
        total_sheet_count: 0,
      },
    };

    const backupSpy = vi.spyOn(clioBridge, 'backupRunDaily').mockResolvedValue({
      status: 'ok',
      data: null,
    });
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    const toastInfoSpy = vi.spyOn(toast, 'info');
    vi.spyOn(clioBridge, 'openWorkspace').mockResolvedValue({
      status: 'ok',
      data: snapshot,
    });

    await useWorkspaceStore.getState().openWorkspace(folderPath);

    expect(backupSpy).not.toHaveBeenCalled();
    const optInCall = toastInfoSpy.mock.calls.find(([, opts]) =>
      Boolean(opts && typeof opts === 'object' && 'action' in opts && opts.action),
    );
    expect(optInCall).toBeTruthy();

    const action = (optInCall![1] as unknown as { action: { onClick: () => void } }).action;
    action.onClick();

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          backup_enabled_workspaces: expect.arrayContaining([folderPath]),
        }),
      );
      expect(backupSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('library_sidebar_starts_collapsed_filters_empty_folders_and_loads_on_click', async () => {
    const lazySnapshot: WorkspaceSnapshot = {
      root_path: 'C:\\Manuscripts\\Proyecto',
      root_name: 'Proyecto',
      tree: {
        rel_path: '',
        name: 'Proyecto',
        sheet_count: 2,
        total_sheet_count: 44,
        loaded: true,
        children: [
          {
            rel_path: 'Scrivener',
            name: 'Scrivener',
            sheet_count: 6,
            total_sheet_count: 42,
            loaded: false,
            children: [
              {
                rel_path: 'Scrivener/Capitulos',
                name: 'Capitulos',
                sheet_count: 36,
                total_sheet_count: 36,
                loaded: false,
                children: [],
              },
            ],
          },
          {
            rel_path: 'Media',
            name: 'Media',
            sheet_count: 0,
            total_sheet_count: 0,
            loaded: false,
            children: [],
          },
        ],
      },
      sheets: [],
    };

    const loadFolderSpy = vi.spyOn(clioBridge, 'loadFolder').mockResolvedValue({
      status: 'ok',
      data: {
        ...lazySnapshot,
        tree: {
          ...lazySnapshot.tree,
          children: [
            { ...lazySnapshot.tree.children[0], loaded: true },
            lazySnapshot.tree.children[1],
          ],
        },
      },
    });
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    const trashSpy = vi.spyOn(clioBridge, 'trashItem');

    useAppStore.setState({ hideEmptyFolders: false, locale: 'en' });
    useWorkspaceStore.setState({ snapshot: lazySnapshot, selectedFolderRelPath: null });

    render(<LibrarySidebar />);

    // Starts collapsed: nested Capitulos not visible in DOM yet
    expect(screen.getByTestId('folder-node-Scrivener')).toBeInTheDocument();
    expect(screen.getByTestId('folder-node-Media')).toBeInTheDocument();
    expect(screen.queryByTestId('folder-node-Scrivener/Capitulos')).not.toBeInTheDocument();

    // Expanding/clicking loads Scrivener lazily and reveals Capitulos
    fireEvent.click(screen.getByTestId('folder-expand-Scrivener'));
    await waitFor(() => {
      expect(loadFolderSpy).toHaveBeenCalledWith('Scrivener', false);
      expect(screen.getByTestId('folder-node-Scrivener/Capitulos')).toBeInTheDocument();
    });

    // Toggling hide empty folders hides Media without deleting anything on disk
    fireEvent.click(screen.getByTestId('toggle-hide-empty-folders-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('folder-node-Media')).not.toBeInTheDocument();
      expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({ hide_empty_folders: true }));
    });
    expect(trashSpy).not.toHaveBeenCalled();
  });

  it('library_sidebar_renders_direct_and_total_counts_and_updates_incrementally', async () => {
    const initial: WorkspaceSnapshot = {
      root_path: 'C:\\Manuscripts\\Novela',
      root_name: 'Novela',
      tree: {
        rel_path: '',
        name: 'Novela',
        sheet_count: 2,
        total_sheet_count: 44,
        loaded: true,
        children: [
          {
            rel_path: 'Scrivener',
            name: 'Scrivener',
            sheet_count: 6,
            total_sheet_count: 42,
            loaded: true,
            children: [
              {
                rel_path: 'Scrivener/Capitulos',
                name: 'Capitulos',
                sheet_count: 36,
                total_sheet_count: 36,
                loaded: true,
                children: [],
              },
            ],
          },
        ],
      },
      sheets: [],
    };

    useAppStore.setState({ hideEmptyFolders: false, locale: 'en' });
    useWorkspaceStore.setState({ snapshot: initial, selectedFolderRelPath: null });

    render(<LibrarySidebar />);

    expect(screen.getByTestId('all-sheets-filter-btn')).toHaveTextContent('44');
    expect(screen.getByTestId('folder-counter-Scrivener')).toHaveTextContent('6 / 42');

    fireEvent.click(screen.getByTestId('folder-expand-Scrivener'));
    await waitFor(() => {
      expect(screen.getByTestId('folder-counter-Scrivener/Capitulos')).toHaveTextContent('36');
    });

    const incremented: WorkspaceSnapshot = {
      ...initial,
      tree: {
        ...initial.tree,
        total_sheet_count: 45,
        children: [
          {
            ...initial.tree.children[0],
            sheet_count: 7,
            total_sheet_count: 43,
          },
        ],
      },
    };
    act(() => {
      useWorkspaceStore.getState().applySnapshot(incremented);
    });

    expect(screen.getByTestId('folder-counter-Scrivener')).toHaveTextContent('7 / 43');
    expect(screen.getByTestId('all-sheets-filter-btn')).toHaveTextContent('45');
  });
});
