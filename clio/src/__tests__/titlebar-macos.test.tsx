import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { TitleBar } from '../components/shell/TitleBar';
import { useAppStore } from '../store/appStore';

describe('REQ-005 macOS-exclusive left traffic lights and no right duplicate controls', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('titlebar_renders_left_traffic_lights_exclusively_on_macos', () => {
    const closeSpy = vi.spyOn(clioBridge, 'closeWindow').mockResolvedValue();
    const minSpy = vi.spyOn(clioBridge, 'minimizeWindow').mockResolvedValue();
    const maxSpy = vi.spyOn(clioBridge, 'toggleMaximizeWindow').mockResolvedValue();

    useAppStore.setState({ platform: 'macos' });
    render(<TitleBar />);

    // Assertion 1: Active left traffic lights present and wired
    expect(screen.getByTestId('mac-traffic-lights-left')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mac-btn-close'));
    fireEvent.click(screen.getByTestId('mac-btn-minimize'));
    fireEvent.click(screen.getByTestId('mac-btn-maximize'));
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(minSpy).toHaveBeenCalledTimes(1);
    expect(maxSpy).toHaveBeenCalledTimes(1);

    // Assertion 2: Zero right-side window close/minimize controls on macos
    expect(screen.queryByTestId('win-controls-right')).not.toBeInTheDocument();
  });
});
