import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MenuBar } from '../components/shell/MenuBar';
import { setActiveLocale } from '../i18n';
import { formatShortcut } from '../lib/shortcutsCatalog';
import { useAppStore } from '../store/appStore';
import { useEditorStore } from '../store/editorStore';
import { useWorkspaceStore } from '../store/workspaceStore';

describe('T-903 MenuBar (second-row menubar, keyboard nav, disabled states, zero future items)', () => {
  beforeEach(() => {
    setActiveLocale('en');
    useAppStore.setState({
      platform: 'windows',
      locale: 'en',
      theme: 'light',
      preferencesOpen: false,
      quickReferenceOpen: false,
      aboutOpen: false,
    });
    useEditorStore.setState({
      relPath: null,
      readOnly: false,
    });
    useWorkspaceStore.setState({
      mountedRoots: [],
      snapshot: null,
      selectedFolderRelPath: null,
    });
  });

  it('renders 6 top-level menus in a role=menubar and navigates triggers with ArrowRight/ArrowLeft', () => {
    render(<MenuBar />);
    const bar = screen.getByRole('menubar');
    expect(bar).toBeInTheDocument();

    const triggers = [
      screen.getByTestId('menubar-trigger-file'),
      screen.getByTestId('menubar-trigger-edit'),
      screen.getByTestId('menubar-trigger-markup'),
      screen.getByTestId('menubar-trigger-view'),
      screen.getByTestId('menubar-trigger-project'),
      screen.getByTestId('menubar-trigger-help'),
    ];
    expect(triggers).toHaveLength(6);

    triggers[0].focus();
    fireEvent.keyDown(triggers[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(triggers[1]);

    fireEvent.keyDown(triggers[1], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(triggers[0]);
  });

  it('opens menu, displays shortcuts matching shortcutsCatalog, disables sheet-dependent items when no sheet is active, and omits unimplemented Stage 10-12 items', () => {
    render(<MenuBar />);

    // Open File menu via pointerDown/click (Radix DropdownMenu opens on pointerDown or Enter/Space)
    const fileTrigger = screen.getByTestId('menubar-trigger-file');
    fireEvent.keyDown(fileTrigger, { key: 'Enter' });

    const prefsItem = screen.getByTestId('menubar-item-preferences');
    expect(prefsItem).toHaveTextContent(formatShortcut('preferences', 'windows'));

    const saveVersionItem = screen.getByTestId('menubar-item-save-snapshot');
    expect(saveVersionItem).toHaveAttribute('data-disabled');

    // Close and open View menu to verify zero unimplemented Stage 10-12 features
    fireEvent.keyDown(prefsItem, { key: 'Escape' });
    const viewTrigger = screen.getByTestId('menubar-trigger-view');
    fireEvent.keyDown(viewTrigger, { key: 'Enter' });
    expect(screen.queryByText(/Outliner/i)).toBeNull();
    expect(screen.queryByText(/Poetry Mode/i)).toBeNull();
    expect(screen.queryByText(/Global Regex/i)).toBeNull();
  });
});
