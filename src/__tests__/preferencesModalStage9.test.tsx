import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { clioBridge } from '../bridge/clioBridge';
import { PreferencesModal } from '../components/preferences/PreferencesModal';
import { getSupportedLocales, setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';

describe('T-904 PreferencesModal (Ctrl+,)', () => {
  beforeEach(() => {
    setActiveLocale('en');
    const locales = getSupportedLocales().map((l) => ({ code: l.code, native_name: l.name }));
    useAppStore.setState({
      preferencesOpen: true,
      locale: 'en',
      theme: 'light',
      uiZoomPct: 100,
      editorZoomPct: 100,
      hideEmptyFolders: false,
      backupEnabledWorkspaces: [],
      availableLanguages: locales,
      editor: {
        page_width: 'regular',
        typewriter_mode: false,
        focus_mode: 'off',
        smart_typography: true,
        vim_mode: false,
      },
    });
    vi.restoreAllMocks();
  });

  it('renders 4 keyboard-navigable tabs and updates language immediately with atomic settingsUpdate', async () => {
    const updateSpy = vi
      .spyOn(clioBridge, 'updateSettings')
      .mockResolvedValue({ status: 'ok', data: {} as never });

    render(<PreferencesModal />);

    expect(screen.getByTestId('preferences-modal')).toBeInTheDocument();
    const tablist = screen.getByRole('tablist');
    expect(tablist).toBeInTheDocument();

    const generalTab = screen.getByTestId('preferences-tab-general');
    const appearanceTab = screen.getByTestId('preferences-tab-appearance');
    expect(generalTab).toHaveAttribute('aria-selected', 'true');

    generalTab.focus();
    fireEvent.keyDown(generalTab, { key: 'ArrowRight' });
    expect(appearanceTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(appearanceTab, { key: 'ArrowLeft' });
    expect(generalTab).toHaveAttribute('aria-selected', 'true');

    const langSelect = screen.getByTestId('preferences-language-select') as HTMLSelectElement;
    expect(langSelect.options.length).toBeGreaterThanOrEqual(19);
    fireEvent.change(langSelect, { target: { value: 'es' } });

    await waitFor(() => {
      expect(useAppStore.getState().locale).toBe('es');
      expect(updateSpy).toHaveBeenCalled();
    });
  });

  it('preserves in-session change and shows non-blocking error toast if disk persistence fails', async () => {
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValue({
      status: 'error',
      error: {
        code: 'IO_PERMISSION_DENIED',
        category: 'io',
        user_key: 'Could not save preferences to disk — permission denied',
        message: 'denied',
        recoverable: true,
      },
    });
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');

    render(<PreferencesModal />);
    const langSelect = screen.getByTestId('preferences-language-select') as HTMLSelectElement;
    fireEvent.change(langSelect, { target: { value: 'es' } });

    await waitFor(() => {
      expect(useAppStore.getState().locale).toBe('es');
      expect(toastSpy).toHaveBeenCalled();
    });
  });
});
