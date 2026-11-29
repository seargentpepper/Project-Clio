import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SnapshotDiffModal } from '../components/shell/SnapshotDiffModal';

describe('T-409 SnapshotDiffModal visual merge viewer and restore', () => {
  it('renders diff stats, CodeMirror merge view, and invokes restore callback', async () => {
    const onRestore = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();

    render(
      <SnapshotDiffModal
        relPath="cap.md"
        diff={{
          snapshot_id: 'snap-1',
          snapshot_text: 'Texto anterior.',
          current_text: 'Texto actual editado.',
          segments: [
            { kind: 'delete', text: 'Texto anterior.' },
            { kind: 'insert', text: 'Texto actual editado.' },
          ],
          added_words: 3,
          removed_words: 2,
        }}
        onClose={onClose}
        onRestore={onRestore}
      />,
    );

    expect(screen.getByTestId('snapshot-diff-modal')).toBeInTheDocument();
    expect(screen.getByTestId('snapshot-merge-view')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('snapshot-restore-btn'));
    await waitFor(() => {
      expect(onRestore).toHaveBeenCalledWith('cap.md', 'snap-1');
    });
  });
});
