import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { EditorStage } from '../components/shell/EditorStage';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-210 / REQ-202: Read-only protection for malformed YAML', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useEditorStore.getState().reset();
    useWorkspaceStore.getState().reset();
  });

  it('opens malformed YAML sheet strictly read-only with repair banner and never saves', async () => {
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    const summary = {
      ...useWorkspaceStore.getState().snapshot!.sheets[0],
      frontmatter_malformed: true,
    };

    vi.spyOn(clioBridge, 'readSheet').mockResolvedValueOnce({
      status: 'ok',
      data: {
        summary,
        body_markdown: '# Malformada\n\nTexto protegido.',
        disk_hash: 'malformed-hash',
        read_only: true,
      },
    });
    const saveSpy = vi.spyOn(clioBridge, 'saveSheet');

    await useWorkspaceStore.getState().selectSheet(summary.rel_path);
    render(<EditorStage />);

    await waitFor(() => {
      expect(screen.getByTestId('malformed-yaml-banner')).toBeInTheDocument();
      expect(screen.getByTestId('editor-canvas')).toBeInTheDocument();
    });

    const cmContent = screen.getByTestId('editor-canvas').querySelector('.cm-content');
    expect(cmContent?.getAttribute('contenteditable')).toBe('false');

    useEditorStore.getState().updateDraft('Intento de cambio');
    await useEditorStore.getState().flushActiveSheet();
    expect(saveSpy).not.toHaveBeenCalled();
  });
});
