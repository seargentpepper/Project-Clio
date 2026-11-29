import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge, type SheetDocument, type WorkspaceSnapshot } from '../bridge/clioBridge';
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

describe('T-312 glueStore external delta and non-destructive conflict rescue', () => {
  beforeEach(() => {
    useGlueStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reloads clean sheets silently and rescues dirty sheets non-destructively', async () => {
    const docA = makeDoc('a.md', '# A\nOriginal', 'h-a1');
    const docB = makeDoc('b.md', '# B\nOriginal', 'h-b1');

    vi.spyOn(clioBridge, 'readSheetsBatch').mockResolvedValue({
      status: 'ok',
      data: [
        { rel_path: 'a.md', document: docA, error: null },
        { rel_path: 'b.md', document: docB, error: null },
      ],
    });

    await useGlueStore.getState().openGlue(['a.md', 'b.md'], 'Acto 1');
    // Leave a.md clean; edit b.md locally
    useGlueStore.getState().updateDraft('b.md', '# B\nEdición local del autor');

    const updatedA = makeDoc('a.md', '# A\nActualizado externamente', 'h-a2');
    const readSpy = vi.spyOn(clioBridge, 'readSheet').mockResolvedValue({
      status: 'ok',
      data: updatedA,
    });

    const snap: WorkspaceSnapshot = {
      root_path: '/demo',
      root_name: 'Demo',
      tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 2, total_sheet_count: 2 },
      sheets: [updatedA.summary, docB.summary],
    };

    const saveSpy = vi.spyOn(clioBridge, 'saveSheet').mockResolvedValue({
      status: 'ok',
      data: {
        outcome: 'conflict_resolved',
        new_hash: 'h-b2',
        summary: makeDoc('b.md', '# B\nEdición local del autor', 'h-b2').summary,
        snapshot: snap,
        conflict_rel_path: 'b (conflicto 2026-11-29 10-00-00).md',
      },
    });

    await useGlueStore.getState().handleExternalDelta({
      snapshot: snap,
      changed_paths: ['a.md', 'b.md'],
    });

    expect(readSpy).toHaveBeenCalledWith('a.md');
    expect(useGlueStore.getState().itemsByPath['a.md'].bodyMarkdown).toBe(
      '# A\nActualizado externamente',
    );
    expect(saveSpy).toHaveBeenCalledWith('b.md', '# B\nEdición local del autor', 'h-b1');
    expect(useGlueStore.getState().itemsByPath['b.md'].bodyMarkdown).toBe(
      '# B\nEdición local del autor',
    );
  });
});
