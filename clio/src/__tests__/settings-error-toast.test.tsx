import { act, render, screen } from '@testing-library/react';
import { Toaster } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clioBridge } from '../bridge/clioBridge';
import { setActiveLocale } from '../i18n';
import { useAppStore } from '../store/appStore';

describe('REQ-013 Non-blocking toast and preserved session state on disk failure', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setActiveLocale('es');
    useAppStore.setState({
      hydrated: true,
      platform: 'windows',
      theme: 'light',
      locale: 'es',
      layout: {
        library_open: true,
        sheet_list_open: true,
        inspector_open: false,
        concentration_mode: false,
        previous_panels: null,
      },
    });
  });

  it('failed_settings_write_returns_recoverable_app_error_keeps_session_state_and_shows_sonner_toast', async () => {
    vi.spyOn(clioBridge, 'updateSettings').mockResolvedValueOnce({
      status: 'error',
      error: {
        code: 'IO_ATOMIC_WRITE_FAILED',
        category: 'io',
        message: 'Simulated read-only disk',
        user_key: 'Could not save preferences to disk',
        recoverable: true,
      },
    });

    render(<Toaster />);

    await act(async () => {
      await useAppStore.getState().setTheme('paper');
    });

    // Assertion 1: Session state keeps 'paper' even though disk write failed
    expect(useAppStore.getState().theme).toBe('paper');
    expect(document.documentElement.dataset.theme).toBe('paper');

    // Assertion 2 & 3: Single non-blocking localized toast shown without throwing
    const notices = await screen.findAllByText(
      'No se pudieron guardar las preferencias en disco',
    );
    expect(notices).toHaveLength(1);
  });
});
