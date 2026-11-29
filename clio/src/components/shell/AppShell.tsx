import { useEffect } from 'react';
import { Toaster } from 'sonner';
import { bindGlobalShortcuts } from '../../lib/shortcuts';
import { useAppStore } from '../../store/appStore';
import { CommandPalette } from '../command/CommandPalette';
import { EditorStage } from './EditorStage';
import { InspectorDrawer } from './InspectorDrawer';
import { LibrarySidebar } from './LibrarySidebar';
import { SheetListPane } from './SheetListPane';
import { TitleBar } from './TitleBar';

export function AppShell() {
  const libraryOpen = useAppStore((s) => s.layout.library_open);
  const sheetListOpen = useAppStore((s) => s.layout.sheet_list_open);
  const inspectorOpen = useAppStore((s) => s.layout.inspector_open);
  const theme = useAppStore((s) => s.theme);

  useEffect(() => {
    return bindGlobalShortcuts();
  }, []);

  return (
    <div
      data-testid="clio-appshell"
      style={{ minWidth: '1024px', minHeight: '640px' }}
      className="w-full h-screen flex flex-col overflow-hidden"
    >
      <TitleBar />
      <div data-testid="workbench-columns" className="flex flex-1 min-h-0 overflow-hidden">
        <div hidden={!libraryOpen} className="h-full flex shrink-0">
          <LibrarySidebar />
        </div>
        <div hidden={!sheetListOpen} className="h-full flex shrink-0">
          <SheetListPane />
        </div>
        <EditorStage />
        <div hidden={!inspectorOpen} className="h-full flex shrink-0">
          <InspectorDrawer />
        </div>
      </div>
      <CommandPalette />
      <Toaster
        position="bottom-right"
        theme={theme === 'night' ? 'dark' : 'light'}
        toastOptions={{
          style: {
            borderRadius: '8px',
            fontSize: '12px',
          },
        }}
      />
    </div>
  );
}
