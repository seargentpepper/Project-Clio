import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { useAppStore } from '../store/appStore';

describe('T-307 ColumnResizeHandle and persisted panel widths', () => {
  beforeEach(() => {
    useAppStore.setState({
      hydrated: true,
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
        library_width: 240,
        sheet_list_width: 272,
      },
    });
  });

  it('drags library resize handle within safe bounds and persists width', () => {
    const updateSpy = vi.spyOn(clioBridge, 'updateSettings');
    render(<AppShell />);

    const handle = screen.getByTestId('resize-library-handle');
    fireEvent.mouseDown(handle, { clientX: 240 });
    fireEvent.mouseMove(window, { clientX: 300 });
    fireEvent.mouseUp(window, { clientX: 300 });

    expect(useAppStore.getState().layout.library_width).toBe(300);
    expect(screen.getByTestId('library-sidebar')).toHaveStyle({ width: '300px' });
    expect(updateSpy).toHaveBeenCalled();

    // Clamp upper bound (360) and lower bound (180)
    fireEvent.mouseDown(handle, { clientX: 300 });
    fireEvent.mouseMove(window, { clientX: 900 });
    fireEvent.mouseUp(window, { clientX: 900 });
    expect(useAppStore.getState().layout.library_width).toBe(360);

    fireEvent.mouseDown(handle, { clientX: 360 });
    fireEvent.mouseMove(window, { clientX: 10 });
    fireEvent.mouseUp(window, { clientX: 10 });
    expect(useAppStore.getState().layout.library_width).toBe(180);

    updateSpy.mockRestore();
  });

  it('preserves custom panel widths across concentration mode toggle', async () => {
    await useAppStore.getState().setLibraryWidth(310, false);
    await useAppStore.getState().setSheetListWidth(340, false);
    await useAppStore.getState().toggleConcentrationMode();
    expect(useAppStore.getState().layout.concentration_mode).toBe(true);
    await useAppStore.getState().toggleConcentrationMode();
    expect(useAppStore.getState().layout.library_width).toBe(310);
    expect(useAppStore.getState().layout.sheet_list_width).toBe(340);
  });
});
