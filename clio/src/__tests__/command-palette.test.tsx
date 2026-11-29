import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';

describe('REQ-008 Spotlight-like CommandPalette (Ctrl/Cmd+K) over cmdk', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setActiveLocale('en');
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValue({
      status: 'ok',
      data: useAppStore.getState().layout as never,
    });
    useAppStore.setState({
      hydrated: true,
      platform: 'windows',
      theme: 'light',
      locale: 'en',
      commandPaletteOpen: false,
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
      },
    });
  });

  it('command_palette_opens_on_mod_k_filters_and_executes_theme_language_and_panel_actions', () => {
    render(<AppShell />);

    // Assertion 1: Opens on Ctrl+K and closes cleanly on Escape
    expect(screen.queryByTestId('command-palette-dialog')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(screen.getByTestId('command-palette-dialog')).toBeInTheDocument();

    const input = screen.getByTestId('command-palette-input');
    fireEvent.keyDown(input, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByTestId('command-palette-dialog')).not.toBeInTheDocument();

    // Assertion 2 & 3: Filters instantaneously and executes theme, panel, and language actions via keyboard Enter
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    const searchInput = screen.getByTestId('command-palette-input');
    fireEvent.change(searchInput, { target: { value: 'Night' } });
    expect(screen.queryByText('Paper')).not.toBeInTheDocument();
    fireEvent.keyDown(searchInput, { key: 'Enter', code: 'Enter' });

    expect(useAppStore.getState().theme).toBe('night');
    expect(screen.queryByTestId('command-palette-dialog')).not.toBeInTheDocument();

    // Toggle Inspector via Command Palette
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    const searchInspector = screen.getByTestId('command-palette-input');
    fireEvent.change(searchInspector, { target: { value: 'Toggle Inspector' } });
    fireEvent.keyDown(searchInspector, { key: 'Enter', code: 'Enter' });
    expect(useAppStore.getState().layout.inspector_open).toBe(true);

    // Switch Language to Español via Command Palette
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    const searchLang = screen.getByTestId('command-palette-input');
    fireEvent.change(searchLang, { target: { value: 'Español' } });
    fireEvent.keyDown(searchLang, { key: 'Enter', code: 'Enter' });
    expect(useAppStore.getState().locale).toBe('es');
  });
});
