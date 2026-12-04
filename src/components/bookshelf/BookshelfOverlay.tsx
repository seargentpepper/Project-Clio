import * as Dialog from '@radix-ui/react-dialog';
import {
  Archive,
  BookOpen,
  FileUp,
  FolderInput,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  Trash2,
  X,
} from 'lucide-react';
import { memo } from 'react';
import { toast } from 'sonner';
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
  const locale = useAppStore((s) => s.locale);
  const recentWorkspaces = useAppStore((s) => s.recentWorkspaces);
  const removeRecentWorkspace = useAppStore((s) => s.removeRecentWorkspace);

  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const mountedRoots = useWorkspaceStore((s) => s.mountedRoots);
  const openWorkspace = useWorkspaceStore((s) => s.openWorkspace);
  const mountFolder = useWorkspaceStore((s) => s.mountFolder);
  const unmountFolder = useWorkspaceStore((s) => s.unmountFolder);
  const pickAndMountFolder = useWorkspaceStore((s) => s.pickAndMountFolder);
  const createBackupNow = useWorkspaceStore((s) => s.createBackupNow);
  const importNeoLibraryInteractive = useWorkspaceStore((s) => s.importNeoLibraryInteractive);
  const importManuscriptFilesInteractive = useWorkspaceStore(
    (s) => s.importManuscriptFilesInteractive,
  );

  void locale;

  if (!open) return null;

  const sessionRoots =
    mountedRoots.length > 0
      ? mountedRoots.map((r) => ({
          root_id: r.root_id,
          root_path: r.root_path,
          root_name: r.root_name,
        }))
      : snapshot
        ? [
            {
              root_id: 'solo',
              root_path: snapshot.root_path,
              root_name: snapshot.root_name,
            },
          ]
        : [];

  const sessionPaths = new Set(sessionRoots.map((r) => r.root_path));
  const recentOnlyPaths = recentWorkspaces.filter((p) => p && !sessionPaths.has(p));
  const hasAny = sessionRoots.length > 0 || recentOnlyPaths.length > 0;

  const handleMountRecent = (projPath: string) => {
    setOpen(false);
    void mountFolder(projPath);
  };

  const handleOpenSolo = (projPath: string) => {
    setOpen(false);
    void openWorkspace(projPath);
  };

  const handleReleaseFromSession = (rootId: string) => {
    void unmountFolder(rootId);
  };

  const handleRemoveRecent = (projPath: string) => {
    if (sessionPaths.has(projPath)) {
      toast.info(t('Release the folder from this session before removing it from history'), {
        duration: 4000,
      });
      return;
    }
    void removeRecentWorkspace(projPath).then(() => {
      toast.info(t('Removed from history — files on disk remain untouched'), {
        duration: 3500,
      });
    });
  };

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
          className="fixed left-1/2 top-1/2 z-50 w-[min(900px,92vw)] max-h-[84vh] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl flex flex-col overflow-hidden outline-none"
        >
          {/* Header */}
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-start justify-between gap-4 px-5 py-3.5 border-b shrink-0"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 stroke-[1.75] text-[var(--clio-accent)] shrink-0" />
                <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)]">
                  {t('Bookshelf')}
                </Dialog.Title>
              </div>
              <p
                data-testid="bookshelf-subtitle"
                className="text-[12px] text-[var(--ink-secondary)] leading-relaxed"
              >
                {t(
                  'Sessions start clean for privacy. Choose which folders to add to this session or open solo.',
                )}
              </p>
            </div>
            <button
              type="button"
              data-testid="bookshelf-close-btn"
              aria-label={t('Close')}
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] shrink-0"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>

          {/* Shelf Body */}
          <div className="flex-1 overflow-y-auto p-6 bg-[var(--bg-canvas)] space-y-6">
            {!hasAny ? (
              <div
                data-testid="bookshelf-empty-state"
                className="py-12 px-4 text-center max-w-[460px] mx-auto space-y-4"
              >
                <p className="text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                  {t('No recent folders yet. Add a folder to this session or import a NEO library.')}
                </p>
                <div className="flex items-center justify-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void pickAndMountFolder();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium bg-[var(--clio-accent)] text-white hover:brightness-105"
                  >
                    <FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>{t('Add Folder to Session…')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void importNeoLibraryInteractive();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <FolderInput className="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>{t('Import NEO Library…')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Section 1: In this session */}
                <section data-testid="bookshelf-section-session" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {t('In this session')}
                    </h3>
                    <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
                      {sessionRoots.length}
                    </span>
                  </div>

                  {sessionRoots.length === 0 ? (
                    <div
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="rounded-[8px] border border-dashed px-4 py-4 text-[12px] text-[var(--ink-secondary)]"
                    >
                      {t('No folders mounted in this session yet')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                      {sessionRoots.map((root) => {
                        const title = root.root_name || basenameFromPath(root.root_path);
                        const cover = generateDeterministicCover(title);
                        return (
                          <div
                            key={root.root_id}
                            data-testid={`bookshelf-card-${title}`}
                            className="flex flex-col gap-2"
                          >
                            <div
                              style={{ background: cover.background }}
                              className="relative w-full aspect-[2/3] rounded-[6px] p-4 flex flex-col justify-between overflow-hidden shadow-md ring-2 ring-[var(--clio-accent)] ring-offset-2 ring-offset-[var(--bg-canvas)]"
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
                                  {t('In session')}
                                </div>
                              </div>
                            </div>
                            <span
                              title={root.root_path}
                              className="text-[11px] text-[var(--ink-muted)] truncate w-full px-0.5"
                            >
                              {root.root_path}
                            </span>
                            <button
                              type="button"
                              data-testid={`bookshelf-unmount-btn-${title}`}
                              onClick={() => handleReleaseFromSession(root.root_id)}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[11px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                            >
                              <FolderMinus className="w-3.5 h-3.5 stroke-[1.75]" />
                              <span>{t('Release from session')}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Section 2: Recent folders (unmounted) */}
                {recentOnlyPaths.length > 0 && (
                  <section data-testid="bookshelf-section-recent" className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        {t('Recent folders')}
                      </h3>
                      <span className="clio-counter tabular-nums text-[11px] text-[var(--ink-muted)]">
                        {recentOnlyPaths.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                      {recentOnlyPaths.map((projPath) => {
                        const title = basenameFromPath(projPath);
                        const cover = generateDeterministicCover(title);
                        return (
                          <div
                            key={projPath}
                            data-testid={`bookshelf-card-${title}`}
                            className="flex flex-col gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => handleMountRecent(projPath)}
                              className="group text-left focus:outline-none"
                            >
                              <div
                                style={{ background: cover.background }}
                                className="relative w-full aspect-[2/3] rounded-[6px] p-4 flex flex-col justify-between overflow-hidden shadow-md transition-transform duration-150 group-hover:-translate-y-1"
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
                                    style={{
                                      color: cover.textColor,
                                      fontFamily: 'var(--font-prose)',
                                    }}
                                    className="text-[15px] font-semibold leading-snug line-clamp-3"
                                  >
                                    {title}
                                  </div>
                                  <div
                                    style={{ color: cover.subtleColor }}
                                    className="text-[10px] font-mono uppercase tracking-wider"
                                  >
                                    Clio
                                  </div>
                                </div>
                              </div>
                            </button>
                            <span
                              title={projPath}
                              className="text-[11px] text-[var(--ink-muted)] truncate w-full px-0.5"
                            >
                              {projPath}
                            </span>
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                data-testid={`bookshelf-mount-btn-${title}`}
                                onClick={() => handleMountRecent(projPath)}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[11px] font-medium bg-[var(--clio-accent)] text-white hover:brightness-105 transition-all"
                              >
                                <FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />
                                <span>{t('Add to this session')}</span>
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  data-testid={`bookshelf-open-solo-btn-${title}`}
                                  onClick={() => handleOpenSolo(projPath)}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[6px] text-[11px] border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                  <FolderOpen className="w-3 h-3 stroke-[1.75]" />
                                  <span className="truncate">{t('Open solo')}</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid={`bookshelf-remove-recent-btn-${title}`}
                                  title={t('Remove from history')}
                                  aria-label={t('Remove from history')}
                                  onClick={() => handleRemoveRecent(projPath)}
                                  className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[6px] text-[11px] text-[var(--ink-secondary)] hover:text-[#D9383A] hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                  <Trash2 className="w-3 h-3 stroke-[1.75]" />
                                  <span className="sr-only">{t('Remove from history')}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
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
                  void pickAndMountFolder();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium bg-[var(--clio-accent)] text-white hover:brightness-105"
              >
                <FolderPlus className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Add Folder to Session…')}</span>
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

              {sessionRoots.length > 0 && (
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

            {sessionRoots.length > 0 && (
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
