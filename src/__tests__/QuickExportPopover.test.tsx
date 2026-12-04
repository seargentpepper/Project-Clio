import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AppError, clioBridge } from '../bridge/clioBridge';
import { QuickExportPopover } from '../components/export/QuickExportPopover';
import { AppShell } from '../components/shell/AppShell';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useExportStore } from '../store/exportStore';
import { useGlueStore } from '../store/glueStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('QuickExportPopover (Stage 5)', () => {
  beforeEach(async () => {
    useExportStore.getState().reset();
    useGlueStore.getState().exitGlue();
    useEditorStore.getState().reset();
    await useAppStore.getState().hydrateFromBootstrap();
    await useWorkspaceStore.getState().openWorkspace('/Demo/Manuscript');
    await useEditorStore.getState().openSheet('Act 1/Scenes/01-arrival.md');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useExportStore.getState().reset();
  });

  it('opens on Ctrl+6, renders live preview metrics/warnings, and switches formats & styles', async () => {
    const previewSpy = vi.spyOn(clioBridge, 'renderExportPreview').mockResolvedValue({
      status: 'ok',
      data: {
        preview_html: '<article><h1>Arrival</h1><p>Preview body</p></article>',
        copy_text: 'Arrival\n\nPreview body',
        word_count: 540,
        estimated_pages: 2,
        warnings: ['Citation key not found in .bib: @missing2025'],
      },
    });

    render(<AppShell />);

    fireEvent.keyDown(window, { key: '6', code: 'Digit6', ctrlKey: true });

    await waitFor(() => {
      expect(screen.getByTestId('quick-export-popover')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByTestId('export-preview-words')).toHaveTextContent('540');
      expect(screen.getByTestId('export-preview-pages')).toHaveTextContent('~2');
      expect(screen.getByTestId('export-preview-warnings')).toHaveTextContent('@missing2025');
    });

    const frame = screen.getByTestId('export-preview-frame');
    expect(frame.getAttribute('srcdoc')).toContain('Preview body');

    // Switch to EPUB -> style select updates to EPUB styles and calls renderExportPreview
    fireEvent.click(screen.getByTestId('export-format-epub'));
    await waitFor(() => {
      const styleSelect = screen.getByTestId('export-style-select') as HTMLSelectElement;
      expect(styleSelect.value).toBe('epub_classic');
    });

    // Switch to HTML -> shows HTML Fragment / Full Document options
    fireEvent.click(screen.getByTestId('export-format-html'));
    await waitFor(() => {
      expect(screen.getByTestId('export-html-mode-fragment')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('export-html-mode-fragment'));

    // Switch to Markdown -> shows .textpack variant
    fireEvent.click(screen.getByTestId('export-format-markdown'));
    await waitFor(() => {
      expect(screen.getByTestId('export-format-text_pack')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('export-format-text_pack'));

    await waitFor(() => {
      expect(previewSpy.mock.calls.length).toBeGreaterThanOrEqual(5);
    });
  });

  it('saves via Save File dialog, handles cancel gracefully, copies to clipboard, and has no auto-open external app action', async () => {
    vi.spyOn(clioBridge, 'renderExportPreview').mockResolvedValue({
      status: 'ok',
      data: {
        preview_html: '<article><p>Clean manuscript</p></article>',
        copy_text: 'Clean manuscript',
        word_count: 120,
        estimated_pages: 1,
        warnings: [],
      },
    });

    const pickSpy = vi
      .spyOn(clioBridge, 'pickExportSavePath')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('/Demo/Exports/Arrival.pdf');

    const writeSpy = vi.spyOn(clioBridge, 'writeExportFile').mockResolvedValue({
      status: 'ok',
      data: {
        output_path: '/Demo/Exports/Arrival.pdf',
        bytes_written: 4096,
        word_count: 120,
        page_count: 1,
        used_pandoc: false,
        warnings: [],
      },
    });

    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: clipboardWrite },
    });

    render(<AppShell />);

    // Open via TitleBar Export button
    fireEvent.click(screen.getByTestId('titlebar-export-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('quick-export-popover')).toBeInTheDocument();
      expect(screen.getByTestId('export-preview-frame')).toBeInTheDocument();
    });

    // Verify no automatic external app opener button exists (Phase 3 Q3 B)
    expect(screen.queryByText(/open in external/i)).not.toBeInTheDocument();

    // First Save click -> user cancels dialog
    fireEvent.click(screen.getByTestId('export-save-btn'));
    await waitFor(() => {
      expect(pickSpy).toHaveBeenCalledTimes(1);
    });
    expect(writeSpy).not.toHaveBeenCalled();

    // Second Save click -> user picks destination path
    fireEvent.click(screen.getByTestId('export-save-btn'));
    await waitFor(() => {
      expect(writeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ format: 'pdf' }),
        '/Demo/Exports/Arrival.pdf',
      );
      expect(screen.getByTestId('export-saved-path')).toHaveTextContent(
        '/Demo/Exports/Arrival.pdf',
      );
    });

    // Copy button copies preview copy_text to clipboard
    fireEvent.click(screen.getByTestId('export-copy-btn'));
    await waitFor(() => {
      expect(clipboardWrite).toHaveBeenCalledWith('Clean manuscript');
    });
  });

  it('export_store_surfaces_plain_string_ipc_errors_instead_of_infinite_loading', async () => {
    vi.spyOn(clioBridge, 'renderExportPreview').mockResolvedValue({
      status: 'error',
      error: 'invalid type: string "academic_apa_7"' as unknown as AppError,
    });

    render(<AppShell />);
    fireEvent.click(screen.getByTestId('titlebar-export-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('export-error-banner')).toHaveTextContent(
        'invalid type: string "academic_apa_7"',
      );
    });
    expect(screen.queryByText('Generating preview…')).not.toBeInTheDocument();
  });

  it('quick_export_displays_clean_markdown_label_and_purpose_note', async () => {
    vi.spyOn(clioBridge, 'renderExportPreview').mockResolvedValue({
      status: 'ok',
      data: {
        preview_html: '<article><p>Clean md</p></article>',
        copy_text: '# Title\n\nBody',
        word_count: 10,
        estimated_pages: 1,
        warnings: [],
      },
    });

    setActiveLocale('en');
    useAppStore.setState({ locale: 'en' });
    render(<QuickExportPopover />);

    await act(async () => {
      await useExportStore.getState().openExport();
    });
    await waitFor(() => {
      expect(screen.getByTestId('export-format-markdown')).toHaveTextContent('Clean Markdown');
    });

    act(() => {
      setActiveLocale('es');
      useAppStore.setState({ locale: 'es' });
    });
    await waitFor(() => {
      expect(screen.getByTestId('export-format-markdown')).toHaveTextContent('Markdown limpio');
    });

    fireEvent.click(screen.getByTestId('export-format-markdown'));
    await waitFor(() => {
      expect(screen.getByTestId('export-markdown-purpose-note')).toBeInTheDocument();
      expect(screen.getByTestId('export-markdown-purpose-note')).toHaveTextContent(/Markdown/i);
    });
  });
});
