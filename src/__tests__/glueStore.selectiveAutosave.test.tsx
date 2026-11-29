import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetDocument, type WorkspaceSnapshot } from '../bridge/clioBridge';
import { AUTOSAVE_DEBOUNCE_MS } from '../store/editorStore';
import { useGlueStore } from '../store/glueStore';

function makeDoc(relPath: string, body: string, hash: string): SheetDocument {
  const fileName = relPath.split('/').pop() ?? relPath;
  return {
    summary: {
      rel_path: relPath,
      folder_rel_path: '',
      file_name: fileName,
      title: fileName,
      excerpt: body,
      word_count: body.trim().split(/\s+/).length,
      char_count: body.length,
      modified_ms: 1000,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
    },
    body_markdown: body,
    disk_hash: hash,
    read_only: false,
  };
}

const SNAP: WorkspaceSnapshot = {
  root_path: '/demo',
  root_name: 'Demo',
  tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 3, total_sheet_count: 3 },
  sheets: [],
};

describe('T-312 glueStore selective autosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGlueStore.getState().reset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('saves only dirty sheets after 800ms debounce leaving untouched sheets unwritten', async () => {
    vi.spyOn(clioBridge, 'readSheetsBatch').mockResolvedValue({
      status: 'ok',
      data: [
        { rel_path: 'a.md', document: makeDoc('a.md', '# A\nUno', 'h-a'), error: null },
        { rel_path: 'b.md', document: makeDoc('b.md', '# B\nDos', 'h-b'), error: null },
        { rel_path: 'c.md', document: makeDoc('c.md', '# C\nTres', 'h-c'), error: null },
      ],
    });

    const saveSpy = vi.spyOn(clioBridge, 'saveSheet').mockImplementation(async (rel, body) => ({
      status: 'ok',
      data: {
        outcome: 'saved',
        new_hash: `new-${rel}`,
        summary: makeDoc(rel, body, `new-${rel}`).summary,
        snapshot: SNAP,
        conflict_rel_path: null,
      },
    }));

    await useGlueStore.getState().openGlue(['a.md', 'b.md', 'c.md'], 'Acto 1');
    useGlueStore.getState().updateDraft('b.md', '# B\nDos editado');

    await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS + 50);

    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(saveSpy).toHaveBeenCalledWith('b.md', '# B\nDos editado', 'h-b');
    expect(useGlueStore.getState().itemsByPath['b.md'].isDirty).toBe(false);
    expect(useGlueStore.getState().itemsByPath['b.md'].diskHash).toBe('new-b.md');
  });
});
