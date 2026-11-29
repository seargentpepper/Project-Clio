import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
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
});
