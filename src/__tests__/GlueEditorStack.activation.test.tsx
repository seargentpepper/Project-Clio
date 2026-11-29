import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetDocument } from '../bridge/clioBridge';
import { GlueEditorStack } from '../editor/GlueEditorStack';
import { GLUE_INITIAL_BATCH, useGlueStore } from '../store/glueStore';

function makeDoc(relPath: string, body: string): SheetDocument {
  const fileName = relPath.split('/').pop() ?? relPath;
  return {
    summary: {
      rel_path: relPath,
      folder_rel_path: '',
      file_name: fileName,
      title: fileName,
      excerpt: body,
      word_count: 3,
      char_count: body.length,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    body_markdown: body,
    disk_hash: `hash-${relPath}`,
    read_only: false,
  };
}

describe('T-313 GlueEditorStack progressive loading and non-blocking error retry card', () => {
  beforeEach(() => {
    useGlueStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders progressive batch, shows cloud placeholder card with retry, and recovers in-place', async () => {
    const paths = Array.from({ length: GLUE_INITIAL_BATCH + 4 }, (_, i) => `s-${i + 1}.md`);
    vi.spyOn(clioBridge, 'readSheetsBatch').mockResolvedValue({
      status: 'ok',
      data: paths.map((p, idx) =>
        idx === 1
          ? {
              rel_path: p,
              document: null,
              error: {
                code: 'SYNC_CLOUD_PLACEHOLDER',
                category: 'sync',
                message: 'Cloud only',
                user_key: 'This file is stored in the cloud and not yet downloaded locally',
                recoverable: true,
              },
            }
          : { rel_path: p, document: makeDoc(p, `# Sheet ${idx + 1}`), error: null },
      ),
    });

    await useGlueStore.getState().openGlue(paths, 'Large Act');
    render(<GlueEditorStack />);

    // Progressive batch initially shows GLUE_INITIAL_BATCH items + Load more button
    expect(screen.getAllByTestId(/^glue-sheet-section-/)).toHaveLength(GLUE_INITIAL_BATCH);
    expect(screen.getByTestId('glue-load-more-btn')).toBeInTheDocument();

    // Cloud placeholder card is visible alongside editable sibling
    expect(screen.getByTestId('glue-error-card-s-2.md')).toBeInTheDocument();
    expect(screen.getByTestId('glue-sheet-editor-s-1.md')).toBeInTheDocument();

    // Retry recovers s-2.md in-place
    vi.spyOn(clioBridge, 'readSheet').mockResolvedValueOnce({
      status: 'ok',
      data: makeDoc('s-2.md', '# Downloaded now'),
    });
    fireEvent.click(screen.getByTestId('glue-retry-btn-s-2.md'));

    await waitFor(() => {
      expect(screen.getByTestId('glue-sheet-editor-s-2.md')).toBeInTheDocument();
    });

    // Clicking Load more mounts remaining 4 sheets
    fireEvent.click(screen.getByTestId('glue-load-more-btn'));
    expect(screen.getAllByTestId(/^glue-sheet-section-/)).toHaveLength(GLUE_INITIAL_BATCH + 4);
  });
});
