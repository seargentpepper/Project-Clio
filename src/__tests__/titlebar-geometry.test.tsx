import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { TitleBar } from '../components/shell/TitleBar';

describe('REQ-003 Unified 44px TitleBar geometry, 1px hairline, and safe drag/maximize', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('titlebar_is_44px_with_drag_region_on_free_space', () => {
    const dragSpy = vi.spyOn(clioBridge, 'startDraggingWindow').mockResolvedValue();
    const maxSpy = vi.spyOn(clioBridge, 'toggleMaximizeWindow').mockResolvedValue();

    render(<TitleBar />);
    const header = screen.getByTestId('clio-titlebar');

    // Assertion 1: Exact 44px (h-11) height and 1px bottom hairline border
    expect(header.style.height).toBe('44px');
    expect(header).toHaveClass('border-b');

    // Assertion 2: Free-space mouseDown initiates window drag, button click does NOT (R-01)
    const dragSurface = screen.getByTestId('titlebar-drag-surface');
    fireEvent.mouseDown(dragSurface, { button: 0 });
    expect(dragSpy).toHaveBeenCalledTimes(1);

    const libraryBtn = screen.getByTestId('toggle-library-btn');
    fireEvent.mouseDown(libraryBtn, { button: 0 });
    expect(dragSpy).toHaveBeenCalledTimes(1);

    // Assertion 3: Double-clicking free drag surface toggles window maximize
    fireEvent.doubleClick(dragSurface);
    expect(maxSpy).toHaveBeenCalledTimes(1);
  });
});
