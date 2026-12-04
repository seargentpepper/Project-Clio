import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '../components/command/CommandPalette';
import { setActiveLocale } from '../i18n';
import { formatShortcut } from '../lib/shortcutsCatalog';
import { useAppStore } from '../store/appStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-906 Guided CommandPalette (Ctrl+K / Ctrl+O)', () => {
  beforeEach(() => {
    setActiveLocale('es');
    useAppStore.setState({
      locale: 'es',
      platform: 'windows',
      theme: 'light',
      commandPaletteOpen: true,
      commandPaletteMode: 'all',
      quickReferenceOpen: false,
      preferencesOpen: false,
    });
    useWorkspaceStore.setState({
      mountedRoots: [
        {
          root_id: 'r1',
          root_path: '/tmp/novela',
          root_name: 'Novela',
          tree: {
            name: 'Novela',
            rel_path: 'root::r1::',
            sheet_count: 1,
            total_sheet_count: 1,
            children: [],
          },
          sheets: [],
        },
      ],
      snapshot: {
        root_path: '/tmp/novela',
        root_name: 'Novela',
        tree: {
          name: 'Novela',
          rel_path: 'root::r1::',
          sheet_count: 1,
          total_sheet_count: 1,
          children: [
            {
              name: 'Acto 1',
              rel_path: 'root::r1::Acto 1',
              sheet_count: 0,
              total_sheet_count: 0,
              children: [],
            },
          ],
        },
        sheets: [
          {
            rel_path: 'root::r1::pruebas-escena.md',
            file_name: 'pruebas-escena.md',
            folder_rel_path: 'root::r1::',
            title: 'Escena del Faro',
            excerpt: 'El faro brillaba',
            word_count: 420,
            char_count: 2100,
            modified_ms: 1,
            frontmatter_malformed: false,
            is_cloud_placeholder: false,
            metadata: {
              status: 'draft',
              keywords: ['climax'],
              synopsis: '',
            },
          },
        ],
      },
      selectSheet: vi.fn().mockResolvedValue(undefined),
      selectFolder: vi.fn().mockResolvedValue(undefined),
    });
  });

  it('shows localized group headings, natural titles, explanatory descriptions, and unified shortcuts', () => {
    render(<CommandPalette />);
    const dialog = screen.getByTestId('command-palette-dialog');

    // Zero raw English group headings in Spanish
    expect(dialog).not.toHaveTextContent('Glue & Splitting');
    // Natural Spanish description for Continuous View & Saved Clippings
    expect(dialog).toHaveTextContent('Vista continua');
    expect(dialog).toHaveTextContent('Une varias hojas de la carpeta en un solo flujo editable');
    expect(dialog).toHaveTextContent(formatShortcut('preferences', 'windows'));
    expect(dialog).toHaveTextContent(formatShortcut('quick_reference', 'windows'));
  });

  it('finds indexed sheets by partial title or tag and opens on click/Enter, and renders helpful empty state', () => {
    render(<CommandPalette />);
    const input = screen.getByTestId('command-palette-input');

    fireEvent.change(input, { target: { value: 'Faro' } });
    const sheetItem = screen.getByText('Escena del Faro');
    expect(sheetItem).toBeInTheDocument();
    fireEvent.click(sheetItem);
    expect(useWorkspaceStore.getState().selectSheet).toHaveBeenCalledWith(
      'root::r1::pruebas-escena.md',
    );

    // Reopen and test empty state actions
    act(() => {
      useAppStore.setState({ commandPaletteOpen: true });
    });
    fireEvent.change(screen.getByTestId('command-palette-input'), {
      target: { value: 'xyz_inexistente_123' },
    });
    expect(screen.getByTestId('command-palette-clear-btn')).toBeInTheDocument();
    const refBtn = screen.getByTestId('command-palette-open-help-btn');
    fireEvent.click(refBtn);
    expect(useAppStore.getState().quickReferenceOpen).toBe(true);
  });

  it('selects Night theme on Enter after filtering Night', () => {
    setActiveLocale('en');
    useAppStore.setState({ locale: 'en', theme: 'light', commandPaletteOpen: true, commandPaletteMode: 'all' });
    useWorkspaceStore.setState({ snapshot: null, mountedRoots: [] });
    render(<CommandPalette />);
    const input = screen.getByTestId('command-palette-input');
    fireEvent.change(input, { target: { value: 'Night' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    expect(useAppStore.getState().theme).toBe('night');
  });
});
