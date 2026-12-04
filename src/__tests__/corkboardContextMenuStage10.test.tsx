import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/shell/AppShell';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useInspectorStore } from '../store/inspectorStore';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-1002 & T-1005 Corkboard context menu & browser menu suppression', () => {
  beforeEach(() => {
    setActiveLocale('en');
    useAppStore.setState({
      hydrated: true,
      locale: 'en',
      platform: 'windows',
      theme: 'light',
    });
    useWorkbenchViewStore.setState({
      corkboardOpen: true,
      splitViewOpen: false,
    });
    useWorkspaceStore.setState({
      mountedRoots: [],
      selectedFolderRelPath: 'Cap 1',
      includeSubfolders: false,
      activeFilterId: null,
      sortRulesByFolder: { 'Cap 1': 'manual' },
      snapshot: {
        root_path: '/tmp/book',
        root_name: 'Book',
        tree: {
          name: 'Book',
          rel_path: '',
          sheet_count: 0,
          total_sheet_count: 2,
          children: [
            { name: 'Cap 1', rel_path: 'Cap 1', sheet_count: 2, total_sheet_count: 2, children: [] },
            { name: 'Cap 2', rel_path: 'Cap 2', sheet_count: 0, total_sheet_count: 0, children: [] },
          ],
        },
        sheets: [
          {
            rel_path: 'Cap 1/escena1.md',
            file_name: 'escena1.md',
            folder_rel_path: 'Cap 1',
            title: 'Escena 1',
            excerpt: 'Inicio',
            word_count: 100,
            char_count: 500,
            modified_ms: 10,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: { status: 'draft', keywords: [], synopsis: 'Sinopsis 1' },
          },
          {
            rel_path: 'Cap 1/rota.md',
            file_name: 'rota.md',
            folder_rel_path: 'Cap 1',
            title: 'Rota',
            excerpt: '',
            word_count: 0,
            char_count: 0,
            modified_ms: 5,
            frontmatter_malformed: true,
            is_cloud_placeholder: false,
            metadata: { status: null, keywords: [], synopsis: null },
          },
        ],
      },
      moveSheetToFolder: vi.fn().mockResolvedValue(true),
    });
    useInspectorStore.setState({
      updateSheetMeta: vi.fn().mockResolvedValue(true),
      takeManualSnapshot: vi.fn().mockResolvedValue(true),
    });
  });

  it('REQ-1001 suppresses browser context menu on cards/panels while preserving it inside editable textarea', () => {
    render(<AppShell />);

    const card = screen.getByTestId('corkboard-card-Cap 1/escena1.md');
    const cardEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 60 });
    card.dispatchEvent(cardEvent);
    expect(cardEvent.defaultPrevented).toBe(true);

    const synopsisTextarea = screen.getByTestId('corkboard-synopsis-Cap 1/escena1.md');
    const textareaEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    synopsisTextarea.dispatchEvent(textareaEvent);
    expect(textareaEvent.defaultPrevented).toBe(false);
  });

  it('REQ-1002 & REQ-1004 opens 11-action menu via right-click and ... button, updates status, moves folder, and disables malformed card metadata actions', () => {
    render(<CorkboardView />);

    const menuBtn = screen.getByTestId('card-menu-trigger-Cap 1/escena1.md');
    fireEvent.click(menuBtn);

    const menu = screen.getByTestId('card-context-menu');
    expect(menu).toBeInTheDocument();
    expect(menu).toHaveTextContent('Open in Editor');
    expect(menu).toHaveTextContent('Open in Split View');
    expect(menu).toHaveTextContent('New Card After');
    expect(menu).toHaveTextContent('Duplicate Sheet');
    expect(menu).toHaveTextContent('Sequence');
    expect(menu).toHaveTextContent('Move to Folder');
    expect(menu).toHaveTextContent('Status');
    expect(menu).toHaveTextContent('Rename');
    expect(menu).toHaveTextContent('Save Version');
    expect(menu).toHaveTextContent('Export This Sheet…');
    expect(menu).toHaveTextContent('Move to Trash');

    // Change status via submenu
    fireEvent.click(screen.getByTestId('card-menu-status-trigger'));
    fireEvent.click(screen.getByTestId('card-menu-status-revision'));
    expect(useInspectorStore.getState().updateSheetMeta).toHaveBeenCalledWith('Cap 1/escena1.md', {
      status: 'revision',
      clear_status: false,
    });

    // Reopen and move folder via submenu
    fireEvent.click(menuBtn);
    fireEvent.click(screen.getByTestId('card-menu-move-trigger'));
    fireEvent.click(screen.getByTestId('card-menu-move-target-Cap 2'));
    expect(useWorkspaceStore.getState().moveSheetToFolder).toHaveBeenCalledWith(
      'Cap 1/escena1.md',
      'Cap 2',
    );

    // Malformed card disables duplicate and status changes
    const brokenMenuBtn = screen.getByTestId('card-menu-trigger-Cap 1/rota.md');
    fireEvent.click(brokenMenuBtn);
    expect(screen.getByTestId('card-menu-duplicate')).toBeDisabled();
    expect(screen.getByTestId('card-menu-status-trigger')).toBeDisabled();
  });
});
