import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetDocument } from '../bridge/clioBridge';
import { GlueEditorStack } from '../editor/GlueEditorStack';
import { useGlueStore } from '../store/glueStore';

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

describe('T-313 GlueEditorStack isolated editors and exit', () => {
  beforeEach(() => {
    useGlueStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts independent CodeMirror instances per sheet and skips non-editable cards', async () => {
    vi.spyOn(clioBridge, 'readSheetsBatch').mockResolvedValue({
      status: 'ok',
      data: [
        { rel_path: 'a.md', document: makeDoc('a.md', 'Line A'), error: null },
        {
          rel_path: 'broken.md',
          document: null,
          error: {
            code: 'SYNC_CLOUD_PLACEHOLDER',
            category: 'sync',
            message: 'cloud',
            user_key: 'This file is stored in the cloud and not yet downloaded locally',
            recoverable: true,
          },
        },
        { rel_path: 'b.md', document: makeDoc('b.md', 'Line B'), error: null },
      ],
    });

    await useGlueStore.getState().openGlue(['a.md', 'broken.md', 'b.md'], 'Chapter');
    render(<GlueEditorStack />);

    const editorA = screen.getByTestId('glue-sheet-editor-a.md');
    const editorB = screen.getByTestId('glue-sheet-editor-b.md');
    expect(editorA.textContent).toContain('Line A');
    expect(editorB.textContent).toContain('Line B');
    expect(screen.getByTestId('glue-error-card-broken.md')).toBeInTheDocument();
  });
});
