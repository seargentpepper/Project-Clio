import * as Dialog from '@radix-ui/react-dialog';
import { Archive, BookOpen, FileUp, FolderInput, FolderOpen, X } from 'lucide-react';
import { memo } from 'react';
import { t } from '../../i18n';
import { generateDeterministicCover } from '../../lib/coverGenerator';
import { useAppStore } from '../../store/appStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

function basenameFromPath(fullPath: string): string {
  const parts = fullPath.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] ?? fullPath;
}

export const BookshelfOverlay = memo(function BookshelfOverlay() {
  const open = useAppStore((s) => s.bookshelfOpen);
  const setOpen = useAppStore((s) => s.setBookshelfOpen);
  const recentWorkspaces = useAppStore((s) => s.recentWorkspaces);

  const activeRoot = useWorkspaceStore((s) => s.snapshot?.root_path ?? null);
  const openWorkspace = useWorkspaceStore((s) => s.openWorkspace);
  const pickAndOpenWorkspace = useWorkspaceStore((s) => s.pickAndOpenWorkspace);
  const createBackupNow = useWorkspaceStore((s) => s.createBackupNow);
  const importNeoLibraryInteractive = useWorkspaceStore((s) => s.importNeoLibraryInteractive);
  const importManuscriptFilesInteractive = useWorkspaceStore(
    (s) => s.importManuscriptFilesInteractive,
  );

  if (!open) return null;

  const projectPaths = Array.from(
    new Set([activeRoot, ...recentWorkspaces].filter((p): p is string => Boolean(p))),
  );

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]" />
        <Dialog.Content
          data-testid="bookshelf-overlay"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[min(860px,90vw)] max-h-[82vh] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl flex flex-col overflow-hidden outline-none"
        >
          {/* Header */}
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
          >
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)]" />
              <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)]">
                {t('Bookshelf')}
              </Dialog.Title>
            </div>
            <button
              type="button"
              data-testid="bookshelf-close-btn"
              aria-label={t('Close')}
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>

          {/* Shelf Grid */}
          <div className="flex-1 overflow-y-auto p-6 bg-[var(--bg-canvas)]">
            {projectPaths.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <p className="text-[13px] text-[var(--ink-secondary)]">
                  {t('No recent projects yet. Open a local folder or import a NEO library.')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                {projectPaths.map((projPath) => {
                  const title = basenameFromPath(projPath);
                  const cover = generateDeterministicCover(title);
                  const isActive = activeRoot === projPath;
                  return (
                    <button
                      key={projPath}
                      type="button"
                      data-testid={`bookshelf-card-${title}`}
                      onClick={() => {
                        setOpen(false);
                        void openWorkspace(projPath);
                      }}
                      className={`group text-left flex flex-col gap-2 focus:outline-none`}
                    >
                      <div
                        style={{ background: cover.background }}
                        className={`relative w-full aspect-[2/3] rounded-[6px] p-4 flex flex-col justify-between overflow-hidden shadow-md transition-transform duration-150 group-hover:-translate-y-1 ${
                          isActive ? 'ring-2 ring-[var(--clio-accent)] ring-offset-2 ring-offset-[var(--bg-canvas)]' : ''
                        }`}
                      >
                        <div
                          style={cover.orbStyle}
                          className="pointer-events-none absolute rounded-full opacity-60 blur-md"
                        />
                        <div
                          style={{ backgroundColor: cover.accentColor }}
                          className="relative w-8 h-0.5 rounded-full"
                        />
                        <div className="relative space-y-1">
                          <div
                            style={{ color: cover.textColor, fontFamily: 'var(--font-prose)' }}
                            className="text-[15px] font-semibold leading-snug line-clamp-3"
                          >
                            {title}
                          </div>
                          <div
                            style={{ color: cover.subtleColor }}
                            className="text-[10px] font-mono uppercase tracking-wider"
                          >
                            {isActive ? t('Active') : 'Clio'}
                          </div>
                        </div>
                      </div>
                      <span
                        title={projPath}
                        className="text-[11px] text-[var(--ink-muted)] truncate w-full px-0.5"
                      >
                        {projPath}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t bg-[var(--bg-sidebar)] shrink-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="bookshelf-open-folder-btn"
                onClick={() => {
                  setOpen(false);
                  void pickAndOpenWorkspace();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium bg-[var(--clio-accent)] text-white hover:brightness-105"
              >
                <FolderOpen className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Open Folder…')}</span>
              </button>

              <button
                type="button"
                data-testid="bookshelf-import-neo-btn"
                onClick={() => {
                  setOpen(false);
                  void importNeoLibraryInteractive();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                <FolderInput className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Import NEO Library…')}</span>
              </button>

              {activeRoot && (
                <button
                  type="button"
                  data-testid="bookshelf-import-files-btn"
                  onClick={() => {
                    setOpen(false);
                    void importManuscriptFilesInteractive();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileUp className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>{t('Import Manuscripts…')}</span>
                </button>
              )}
            </div>

            {activeRoot && (
              <button
                type="button"
                data-testid="bookshelf-backup-btn"
                onClick={() => void createBackupNow()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <Archive className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Backup Now (.zip)')}</span>
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});
