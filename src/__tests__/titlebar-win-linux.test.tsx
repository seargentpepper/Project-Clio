import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type PlatformKind } from '../bridge/clioBridge';
import { TitleBar } from '../components/shell/TitleBar';
import { useAppStore } from '../store/appStore';
import { useExportStore } from '../store/exportStore';

describe('REQ-004 Right-aligned window controls on Windows and Linux without macOS traffic lights', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({
      platform: 'windows',
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
        library_width: null,
        sheet_list_width: null,
      },
    });
  });

  it.each<PlatformKind>(['windows', 'linux'])(
    'titlebar_renders_right_controls_and_no_traffic_lights_on_windows_and_linux (%s)',
    (platform) => {
      const minSpy = vi.spyOn(clioBridge, 'minimizeWindow').mockResolvedValue();
      const maxSpy = vi.spyOn(clioBridge, 'toggleMaximizeWindow').mockResolvedValue();
      const closeSpy = vi.spyOn(clioBridge, 'closeWindow').mockResolvedValue();

      useAppStore.setState({ platform });
      render(<TitleBar />);

      // Assertion 1: Right controls exist at the right end of TitleBar
      const rightControls = screen.getByTestId('win-controls-right');
      expect(rightControls).toBeInTheDocument();

      // Assertion 2: Minimize, Maximize/Restore, and Close invoke clioBridge actions
      fireEvent.click(screen.getByTestId('win-btn-minimize'));
      fireEvent.click(screen.getByTestId('win-btn-maximize'));
      fireEvent.click(screen.getByTestId('win-btn-close'));
      expect(minSpy).toHaveBeenCalledTimes(1);
      expect(maxSpy).toHaveBeenCalledTimes(1);
      expect(closeSpy).toHaveBeenCalledTimes(1);

      // Assertion 3: Zero macOS traffic lights on the left
      expect(screen.queryByTestId('mac-traffic-lights-left')).not.toBeInTheDocument();
    },
  );

  it('titlebar_single_click_on_nested_svg_triggers_action_without_drag_or_maximize', () => {
    const dragSpy = vi.spyOn(clioBridge, 'startDraggingWindow').mockResolvedValue();
    const maxSpy = vi.spyOn(clioBridge, 'toggleMaximizeWindow').mockResolvedValue();
    const openExportSpy = vi.spyOn(useExportStore.getState(), 'openExport').mockResolvedValue();

    useAppStore.setState({ platform: 'windows' });
    render(<TitleBar />);

    const libBtn = screen.getByTestId('toggle-library-btn');
    const libSvg = libBtn.querySelector('svg');
    const libInner = libSvg?.querySelector('path, rect, line') ?? libSvg;
    expect(libInner).toBeTruthy();

    // Single click on inner SVG/path toggles library in 1 click without dragging or maximizing
    fireEvent.mouseDown(libInner!, { button: 0, detail: 1 });
    fireEvent.click(libInner!);
    expect(useAppStore.getState().layout.library_open).toBe(false);
    expect(dragSpy).not.toHaveBeenCalled();

    // Double click on SVG inside export button must not maximize window
    const exportBtn = screen.getByTestId('titlebar-export-btn');
    const exportSvg = exportBtn.querySelector('svg');
    expect(exportSvg).toBeTruthy();
    fireEvent.mouseDown(exportSvg!, { button: 0, detail: 1 });
    fireEvent.click(exportSvg!);
    fireEvent.doubleClick(exportSvg!);
    expect(openExportSpy).toHaveBeenCalledTimes(1);
    expect(dragSpy).not.toHaveBeenCalled();
    expect(maxSpy).not.toHaveBeenCalled();

    // Dragging & double-click maximize remain active on free titlebar-drag-surface
    const dragSurface = screen.getByTestId('titlebar-drag-surface');
    fireEvent.mouseDown(dragSurface, { button: 0, detail: 1 });
    fireEvent.doubleClick(dragSurface);
    expect(dragSpy).toHaveBeenCalledTimes(1);
    expect(maxSpy).toHaveBeenCalledTimes(1);
  });
});
