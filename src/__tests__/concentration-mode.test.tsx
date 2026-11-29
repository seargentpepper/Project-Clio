import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { useAppStore } from '../store/appStore';

describe('REQ-007 Concentration Mode collapses peripherals and restores exact previous panels', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValue({
      status: 'ok',
      data: useAppStore.getState().layout as never,
    });
    // Start with asymmetric custom panel combination: Library=true, SheetList=false, Inspector=true
    useAppStore.setState({
      hydrated: true,
      platform: 'windows',
      theme: 'light',
      locale: 'en',
      layout: {
        library_open: true,
        sheet_list_open: false,
        inspector_open: true,
        concentration_mode: false,
        previous_panels: null,
      },
    });
  });

  it('concentration_mode_collapses_all_peripherals_and_restores_exact_previous_panels', () => {
    render(<AppShell />);

    expect(screen.getByTestId('library-sidebar')).toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).not.toBeVisible();
    expect(screen.getByTestId('inspector-drawer')).toBeVisible();

    // Assertion 1: Entering Concentration Mode (Ctrl+3) collapses all peripheral panels and centers stage
    fireEvent.keyDown(window, { key: '3', code: 'Digit3', ctrlKey: true });
    expect(useAppStore.getState().layout.concentration_mode).toBe(true);
    expect(screen.getByTestId('library-sidebar')).not.toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).not.toBeVisible();
    expect(screen.getByTestId('inspector-drawer')).not.toBeVisible();
    expect(screen.getByTestId('editor-stage')).toBeVisible();

    // Assertion 2: Exiting Concentration Mode (Ctrl+3 again) restores exact { true, false, true } combination
    fireEvent.keyDown(window, { key: '3', code: 'Digit3', ctrlKey: true });
    expect(useAppStore.getState().layout.concentration_mode).toBe(false);
    expect(screen.getByTestId('library-sidebar')).toBeVisible();
    expect(screen.getByTestId('sheetlist-pane')).not.toBeVisible();
    expect(screen.getByTestId('inspector-drawer')).toBeVisible();
  });
});
