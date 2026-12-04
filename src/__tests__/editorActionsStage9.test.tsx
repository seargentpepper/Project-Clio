import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorCanvas } from '../editor/EditorCanvas';
import {
  applyEditorBlockStyle,
  applyEditorHeading,
  focusActiveEditor,
  insertEditorElement,
  pastePlainTextToEditor,
  redoEditor,
  registerEditorActions,
  toggleEditorInlineFormat,
  toggleEditorList,
  undoEditor,
} from '../editor/editorActions';
import { useEditorStore } from '../store/editorStore';

describe('T-902 editorActions & EditorCanvas formatting/edit hooks', () => {
  beforeEach(() => {
    registerEditorActions(null);
    useEditorStore.setState({
      relPath: 'cap1.md',
      bodyMarkdown: 'Hola mundo',
      readOnly: false,
      docVersion: 1,
      externalReloadSeq: 0,
    });
  });

  it('returns false safely when no active EditorCanvas is mounted', async () => {
    expect(applyEditorHeading(2)).toBe(false);
    expect(toggleEditorInlineFormat('bold')).toBe(false);
    expect(toggleEditorList('task')).toBe(false);
    expect(applyEditorBlockStyle('quote')).toBe(false);
    expect(insertEditorElement('comment')).toBe(false);
    expect(undoEditor()).toBe(false);
    expect(redoEditor()).toBe(false);
    expect(focusActiveEditor()).toBe(false);
    await expect(pastePlainTextToEditor()).resolves.toBe(false);
  });

  it('executes heading, inline wrap/unwrap, list, block style, insert, undo/redo, paste and focus on mounted EditorCanvas', async () => {
    const { unmount } = render(<EditorCanvas relPath="cap1.md" />);
    try {
      expect(applyEditorHeading(2)).toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toBe('## Hola mundo');

      expect(toggleEditorList('task')).toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toContain('- [ ] ');

      expect(applyEditorBlockStyle('quote')).toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toContain('> ');

      expect(toggleEditorInlineFormat('bold')).toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toContain('****');

      expect(insertEditorElement('comment')).toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toContain('%%');

      expect(undoEditor()).toBe(true);
      expect(redoEditor()).toBe(true);
      expect(focusActiveEditor()).toBe(true);

      const readText = vi.fn().mockResolvedValue('Texto plano');
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText },
      });
      await expect(pastePlainTextToEditor()).resolves.toBe(true);
      expect(useEditorStore.getState().bodyMarkdown).toContain('Texto plano');

      readText.mockRejectedValueOnce(new Error('denied'));
      await expect(pastePlainTextToEditor()).resolves.toBe(false);
    } finally {
      unmount();
    }
  });
});
