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
      word_count: 3,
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

describe('T-314 Split Sheet at Cursor in Glue Mode', () => {
  beforeEach(() => {
    useGlueStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('splits active sheet, inserts new sheet immediately below, and rejects empty halves', async () => {
    const doc1 = makeDoc('cap-1.md', '# Cap 1\nPrimera\n\n## Escena 2\nSegunda', 'h1');
    vi.spyOn(clioBridge, 'readSheetsBatch').mockResolvedValue({
      status: 'ok',
      data: [{ rel_path: 'cap-1.md', document: doc1, error: null }],
    });

    await useGlueStore.getState().openGlue(['cap-1.md'], 'Novela');

    // Empty half is rejected cleanly without IPC call
    const splitSpy = vi.spyOn(clioBridge, 'splitSheetAtOffset');
    const rejected = await useGlueStore.getState().splitSheet('cap-1.md', '', '# Everything');
    expect(rejected).toBeNull();
    expect(splitSpy).not.toHaveBeenCalled();

    const newDoc = makeDoc('Escena 2.md', '## Escena 2\nSegunda', 'h2');
    const updatedOrig = makeDoc('cap-1.md', '# Cap 1\nPrimera', 'h1-new');
    const snap: WorkspaceSnapshot = {
      root_path: '/demo',
      root_name: 'Demo',
      tree: { rel_path: '', name: 'Demo', children: [], sheet_count: 2, total_sheet_count: 2 },
      sheets: [updatedOrig.summary, newDoc.summary],
    };

    splitSpy.mockResolvedValueOnce({
      status: 'ok',
      data: {
        snapshot: snap,
        original_save: {
          outcome: 'saved',
          new_hash: 'h1-new',
          summary: updatedOrig.summary,
          snapshot: snap,
          conflict_rel_path: null,
        },
        new_sheet_document: newDoc,
      },
    });

    const created = await useGlueStore
      .getState()
      .splitSheet('cap-1.md', '# Cap 1\nPrimera', '## Escena 2\nSegunda');

    expect(created).toBe('Escena 2.md');
    expect(useGlueStore.getState().orderedPaths).toEqual(['cap-1.md', 'Escena 2.md']);
    expect(useGlueStore.getState().focusedRelPath).toBe('Escena 2.md');
  });
});
