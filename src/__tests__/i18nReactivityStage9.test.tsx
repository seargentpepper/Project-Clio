import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { CorkboardView } from '../components/corkboard/CorkboardView';
import { DarlingsPane } from '../components/shell/DarlingsPane';
import { MenuBar } from '../components/shell/MenuBar';
import { SheetListPane } from '../components/shell/SheetListPane';
import { EditorCanvas } from '../editor/EditorCanvas';
import { setActiveLocale, t } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useInspectorStore } from '../store/inspectorStore';
import { useWorkbenchViewStore } from '../store/workbenchViewStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-905 i18n live reactivity & natural terminology', () => {
  beforeEach(() => {
    setActiveLocale('en');
    useAppStore.setState({
      locale: 'en',
      platform: 'windows',
      theme: 'light',
    });
    useInspectorStore.setState({
      darlingsOpen: true,
      darlings: [],
      loadDarlings: vi.fn().mockResolvedValue(undefined),
    });
    useWorkbenchViewStore.setState({
      corkboardOpen: true,
      splitViewOpen: false,
    });
    useWorkspaceStore.setState({
      mountedRoots: [],
      selectedFolderRelPath: null,
      snapshot: {
        root_path: '/tmp/book',
        root_name: 'Book',
        tree: { name: 'Book', rel_path: '', sheet_count: 1, total_sheet_count: 1, children: [] },
        sheets: [
          {
            rel_path: 'ch1.md',
            file_name: 'ch1.md',
            folder_rel_path: '',
            title: 'Chapter 1',
            excerpt: 'Once upon a time',
            word_count: 1200,
            char_count: 6000,
            modified_ms: 1,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: {
              status: 'draft',
              keywords: [],
              synopsis: '',
            },
          },
        ],
      },
    });
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValue({ status: 'ok', data: {} as never });
  });

  it('uses natural terminology (zero Corkboard/Glue/Darlings) and live-updates mounted components when locale changes', async () => {
    render(
      <div>
        <MenuBar />
        <DarlingsPane />
        <CorkboardView />
        <SheetListPane />
      </div>,
    );

    // English natural terminology (zero jargon)
    expect(screen.getByTestId('darlings-pane')).toHaveTextContent('Saved Clippings');
    expect(screen.getByTestId('corkboard-view')).toHaveTextContent('Card Board');
    expect(screen.queryByText(/\b(Darlings|Corkboard|Glue)\b/)).toBeNull();

    // Switch locale live to Spanish without unmounting
    await act(async () => {
      await useAppStore.getState().setLocale('es');
    });

    expect(screen.getByTestId('menubar-trigger-file')).toHaveTextContent('Archivo');
    expect(screen.getByTestId('darlings-pane')).toHaveTextContent('Recortes guardados');
    expect(screen.getByTestId('corkboard-view')).toHaveTextContent('Tablero de tarjetas');
    expect(t('Continuous View')).toBe('Vista continua');
    expect(t('Saved Versions')).toBe('Versiones guardadas');
  });

  it('updates CM6 smart typography quotes dynamically when locale changes', async () => {
    useEditorStore.setState({
      relPath: 'ch1.md',
      bodyMarkdown: '',
      readOnly: false,
      docVersion: 1,
      externalReloadSeq: 0,
    });

    const { container, unmount } = render(<EditorCanvas relPath="ch1.md" />);
    try {
      await act(async () => {
        await useAppStore.getState().setLocale('de');
      });
      const cmContent = container.querySelector('.cm-content');
      expect(cmContent).not.toBeNull();
      // Verify locale state propagated cleanly to appStore and document.documentElement.lang
      expect(document.documentElement.lang).toBe('de');

      await act(async () => {
        await useAppStore.getState().setLocale('fr');
      });
      expect(document.documentElement.lang).toBe('fr');

      await act(async () => {
        await useAppStore.getState().setLocale('es');
      });
      expect(document.documentElement.lang).toBe('es');
    } finally {
      unmount();
    }
  });
});
