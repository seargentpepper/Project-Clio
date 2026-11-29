import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type PlatformKind } from '../bridge/clioBridge';
import { TitleBar } from '../components/shell/TitleBar';
import { useAppStore } from '../store/appStore';

describe('REQ-004 Right-aligned window controls on Windows and Linux without macOS traffic lights', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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
});
