import { memo, useEffect, useRef } from 'react';

interface ColumnResizeHandleProps {
  testId: string;
  label: string;
  currentWidth: number;
  minWidth: number;
  maxWidth: number;
  onResize: (nextWidth: number, persist: boolean) => void;
}

export const ColumnResizeHandle = memo(function ColumnResizeHandle({
  testId,
  label,
  currentWidth,
  minWidth,
  maxWidth,
  onResize,
}: ColumnResizeHandleProps) {
  const dragStateRef = useRef<{ startX: number; startWidth: number; latestWidth: number } | null>(
    null,
  );
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;

  const clamp = (w: number) => Math.max(minWidth, Math.min(maxWidth, Math.round(w)));

  useEffect(() => {
    const onMove = (ev: MouseEvent) => {
      const state = dragStateRef.current;
      if (!state || !Number.isFinite(ev.clientX)) return;
      const delta = ev.clientX - state.startX;
      const next = Math.max(minWidth, Math.min(maxWidth, Math.round(state.startWidth + delta)));
      if (next !== state.latestWidth) {
        state.latestWidth = next;
        onResizeRef.current(next, false);
      }
    };

    const onUp = () => {
      const state = dragStateRef.current;
      if (!state) return;
      dragStateRef.current = null;
      onResizeRef.current(state.latestWidth, true);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [minWidth, maxWidth]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!Number.isFinite(e.clientX)) return;
    dragStateRef.current = {
      startX: e.clientX,
      startWidth: currentWidth,
      latestWidth: currentWidth,
    };
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onResize(clamp(currentWidth - 16), true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onResize(clamp(currentWidth + 16), true);
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={currentWidth}
      data-testid={testId}
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
      className="w-[4px] -ml-[2px] z-10 h-full shrink-0 cursor-col-resize bg-transparent hover:bg-[var(--clio-accent)]/40 focus:bg-[var(--clio-accent)]/50 focus:outline-none transition-colors"
    />
  );
});
