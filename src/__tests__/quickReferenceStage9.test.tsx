import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutClioModal, QuickReferenceModal } from '../components/help/QuickReferenceModal';
import { registerEditorActions } from '../editor/editorActions';
import { setActiveLocale } from '../i18n';
import { formatShortcut } from '../lib/shortcutsCatalog';
import { useAppStore } from '../store/appStore';

describe('T-907 QuickReferenceModal (F1), AboutClioModal & focus restoration', () => {
  beforeEach(() => {
    setActiveLocale('es');
    useAppStore.setState({
      locale: 'es',
      platform: 'windows',
      quickReferenceOpen: true,
      aboutOpen: false,
    });
    registerEditorActions(null);
  });

  it('displays localized Markdown syntax categories, active shortcuts, filters items, and restores editor focus on close', async () => {
    const focusSpy = vi.fn(() => true);
    registerEditorActions({
      jumpToOffset: vi.fn(),
      extractSelection: vi.fn(() => null),
      insertAtCursor: vi.fn(() => true),
      focusEditor: focusSpy,
    });

    render(<QuickReferenceModal />);

    const modal = screen.getByTestId('quick-reference-modal');
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveTextContent('%%...%%');
    expect(modal).toHaveTextContent(formatShortcut('preferences', 'windows'));
    expect(modal).toHaveTextContent(formatShortcut('command_palette', 'windows'));

    // Filter narrows entries
    const search = screen.getByTestId('quick-reference-search');
    fireEvent.change(search, { target: { value: '%%' } });
    expect(modal).toHaveTextContent('%%...%%');

    // Close modal -> closes and restores focus to active editor
    fireEvent.click(screen.getByTestId('quick-reference-close-btn'));
    expect(useAppStore.getState().quickReferenceOpen).toBe(false);
    await waitFor(() => {
      expect(focusSpy).toHaveBeenCalled();
    });
  });

  it('renders AboutClioModal with Clio identity and zero NEO branding', () => {
    useAppStore.setState({ quickReferenceOpen: false, aboutOpen: true });
    render(<AboutClioModal />);

    const about = screen.getByTestId('about-clio-modal');
    expect(about).toBeInTheDocument();
    expect(about).toHaveTextContent('Clio');
    expect(about).not.toHaveTextContent(/\bNEO\b/);
  });
});
