import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { keyLetter } from '../lib/shortcuts';
import { useAppStore } from '../store/appStore';

describe('REQ-006 Interactive Library, SheetList, and Inspector toggles + international keyboards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValue({
      status: 'ok',
      data: useAppStore.getState().layout as never,
    });
    useAppStore.setState({
      hydrated: true,
      platform: 'windows',
      theme: 'light',
      locale: 'en',
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
      },
    });
  });

  it('panel_shortcuts_toggle_library_sheetlist_and_inspector_independently_across_keyboards', () => {
    render(<AppShell />);

    expect(screen.getByTestId('library-sidebar')).toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).toBeVisible();
    expect(screen.getByTestId('inspector-drawer')).not.toBeVisible();

    // Assertion 1 & 2: Independent toggle of Library (Ctrl+1), Inspector (Ctrl+4), and <16ms steady-state response
    fireEvent.keyDown(window, { key: '1', code: 'Digit1', ctrlKey: true });
    expect(screen.getByTestId('library-sidebar')).not.toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).toBeVisible();

    const t0 = performance.now();
    fireEvent.keyDown(window, { key: '4', code: 'Digit4', ctrlKey: true });
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(16);
    expect(screen.getByTestId('inspector-drawer')).toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).toBeVisible();

    // Assertion 3: Non-US keyboard layouts (AZERTY unshifted '&' on Digit1, and Dvorak/Cyrillic keyLetter)
    fireEvent.keyDown(window, { key: '&', code: 'Digit1', ctrlKey: true });
    expect(screen.getByTestId('library-sidebar')).toBeVisible();

    fireEvent.click(screen.getByTestId('toggle-sheetlist-btn'));
    expect(screen.getByTestId('sheetlist-pane')).not.toBeVisible();

    expect(keyLetter({ key: 'x', code: 'KeyB' })).toBe('x'); // Dvorak
    expect(keyLetter({ key: 'к', code: 'KeyK' })).toBe('k'); // Cyrillic fallback to physical KeyK
  });
});
