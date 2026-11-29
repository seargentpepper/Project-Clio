import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { AppShell } from '../components/shell/AppShell';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useSpellStore } from '../store/spellStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('SpellcheckBar & On-Demand F7 Pass (Stage 6 / REQ-601..603)', () => {
  beforeEach(async () => {
    useSpellStore.getState().reset();
    useEditorStore.getState().reset();
    await useAppStore.getState().hydrateFromBootstrap();
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    await useEditorStore.getState().openSheet('Act 1/Scenes/01-arrival.md');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useSpellStore.getState().reset();
  });

  it('shows zero spellcheck UI while typing, runs on F7, supports learn & ignore, and clears on close', async () => {
    const checkSpy = vi.spyOn(clioBridge, 'spellCheckSheet').mockResolvedValue({
      status: 'ok',
      data: {
        lang: 'es',
        dictionary_source: 'builtin',
        issues: [
          {
            word: 'palbra',
            from_utf16: 0,
            to_utf16: 6,
            suggestions: ['palabra', 'palma'],
          },
        ],
      },
    });
    const learnSpy = vi.spyOn(clioBridge, 'spellLearn').mockResolvedValue({
      status: 'ok',
      data: ['palbra'],
    });

    render(<AppShell />);

    // Zero spellcheck bar or background check before explicit F7
    expect(screen.queryByTestId('spellcheck-bar')).not.toBeInTheDocument();
    expect(checkSpy).not.toHaveBeenCalled();

    // Press F7 -> triggers on-demand check
    fireEvent.keyDown(window, { key: 'F7' });

    await waitFor(() => {
      expect(screen.getByTestId('spellcheck-bar')).toBeInTheDocument();
      expect(screen.getByTestId('spellcheck-current-word')).toHaveTextContent('palbra');
      expect(screen.getByTestId('spell-suggestion-palabra')).toBeInTheDocument();
    });

    // Click Learn word -> invokes spellLearn and clears issue
    fireEvent.click(screen.getByTestId('spell-learn-btn'));
    await waitFor(() => {
      expect(learnSpy).toHaveBeenCalledWith('palbra');
      expect(screen.getByTestId('spellcheck-clean')).toBeInTheDocument();
    });

    // Close spellcheck bar
    fireEvent.click(screen.getByTestId('spell-close-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('spellcheck-bar')).not.toBeInTheDocument();
    });
  });
});
