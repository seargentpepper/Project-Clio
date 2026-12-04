import { getCurrentWindow } from '@tauri-apps/api/window';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import {
  commands,
  events,
  type AppError,
  type BackupEntry,
  type BackupResult,
  type BatchSheetItem,
  type BootstrapPayload,
  type ConflictResolvedEvent,
  type CreateSheetResult,
  type DailyCountEntry,
  type DailyCountsPayload,
  type DarlingEntry,
  type DarlingsPayload,
  type DiffSegment,
  type DiffSegmentKind,
  type EditorSettings,
  type ExportCleanOptions,
  type ExportFormat,
  type ExportMetadata,
  type ExportPreviewResult,
  type ExportProgressEvent,
  type ExportRequest,
  type ExportStyleId,
  type ExportWriteResult,
  type FocusMode,
  type FolderNode,
  type GoalFilterState,
  type HtmlMode,
  type ImportProgressEvent,
  type ImportResult,
  type KeywordMatchMode,
  type LanguageOption,
  type MountStatus,
  type MountedWorkspacePayload,
  type MountedWorkspaceSnapshot,
  type MoveItemResult,
  type PageOrientation,
  type PageWidth,
  type PanelLayoutState,
  type PaperSize,
  type PlatformKind,
  type RenameItemResult,
  type RestoreSnapshotResult,
  type Result as IpcResult,
  type SavedFiltersPayload,
  type SavedSmartFilter,
  type SessionRootsPayload,
  type SettingsPatch,
  type SheetDocument,
  type SheetMetaPatch,
  type SheetMetadata,
  type SheetPreview,
  type SheetSaveOutcome,
  type SheetSaveResult,
  type SheetSummary,
  type SmartFilterQuery,
  type SnapshotDiffResult,
  type SnapshotEntry,
  type SnapshotKind,
  type SortRuleKind,
  type SpellCheckResult,
  type SpellIssue,
  type SpellLanguageInfo,
  type SplitSheetResult,
  type ThemeMode,
  type UpdateMetaResult,
  type UserSettings,
  type WorkspaceDeltaEvent,
  type WorkspaceSnapshot,
  type WorkspaceSortRules,
} from '../ipc/bindings';

export type {
  AppError,
  BackupEntry,
  BackupResult,
  BatchSheetItem,
  BootstrapPayload,
  ConflictResolvedEvent,
  CreateSheetResult,
  DailyCountEntry,
  DailyCountsPayload,
  DarlingEntry,
  DarlingsPayload,
  DiffSegment,
  DiffSegmentKind,
  EditorSettings,
  ExportCleanOptions,
  ExportFormat,
  ExportMetadata,
  ExportPreviewResult,
  ExportProgressEvent,
  ExportRequest,
  ExportStyleId,
  ExportWriteResult,
  FocusMode,
  FolderNode,
  GoalFilterState,
  HtmlMode,
  ImportProgressEvent,
  ImportResult,
  IpcResult,
  KeywordMatchMode,
  LanguageOption,
  MountStatus,
  MountedWorkspacePayload,
  MountedWorkspaceSnapshot,
  MoveItemResult,
  PageOrientation,
  PageWidth,
  PanelLayoutState,
  PaperSize,
  PlatformKind,
  RenameItemResult,
  RestoreSnapshotResult,
  SavedFiltersPayload,
  SavedSmartFilter,
  SessionRootsPayload,
  SettingsPatch,
  SheetDocument,
  SheetMetaPatch,
  SheetMetadata,
  SheetPreview,
  SheetSaveOutcome,
  SheetSaveResult,
  SheetSummary,
  SmartFilterQuery,
  SnapshotDiffResult,
  SnapshotEntry,
  SnapshotKind,
  SortRuleKind,
  SpellCheckResult,
  SpellIssue,
  SpellLanguageInfo,
  SplitSheetResult,
  ThemeMode,
  UpdateMetaResult,
  UserSettings,
  WorkspaceDeltaEvent,
  WorkspaceSnapshot,
  WorkspaceSortRules,
};

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'de', native_name: 'Deutsch' },
  { code: 'de-CH', native_name: 'Deutsch (Schweiz)' },
  { code: 'el', native_name: 'Ελληνικά' },
  { code: 'en', native_name: 'English' },
  { code: 'es', native_name: 'Español' },
  { code: 'fr', native_name: 'Français' },
  { code: 'fr-CA', native_name: 'Français (Canada)' },
  { code: 'hu', native_name: 'Magyar' },
  { code: 'it', native_name: 'Italiano' },
  { code: 'ko', native_name: '한국어' },
  { code: 'nl', native_name: 'Nederlands' },
  { code: 'pl', native_name: 'Polski' },
  { code: 'pt', native_name: 'Português' },
  { code: 'pt-PT', native_name: 'Português (Portugal)' },
  { code: 'ro', native_name: 'Română' },
  { code: 'ru', native_name: 'Русский' },
  { code: 'tr', native_name: 'Türkçe' },
  { code: 'uk', native_name: 'Українська' },
  { code: 'vi', native_name: 'Tiếng Việt' },
];

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function detectBrowserPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('mac')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}

let browserSettingsCache: UserSettings = {
  schema_version: 1,
  theme: 'light',
  ui_language: 'en',
  layout: {
    library_open: true,
    sheet_list_open: true,
    inspector_open: false,
    concentration_mode: false,
    previous_panels: null,
    library_width: null,
    sheet_list_width: null,
  },
  last_workspace_path: null,
  recent_workspaces: [],
  editor: {
    page_width: 'regular',
    typewriter_mode: false,
    focus_mode: 'off',
    smart_typography: true,
    vim_mode: false,
  },
  ui_zoom_pct: 100,
  editor_zoom_pct: 100,
  spell_language: null,
  backup_enabled_workspaces: [],
  hide_empty_folders: false,
};

function computeBrowserHash(content: string): string {
  let h1 = 0xdeadbeef ^ content.length;
  let h2 = 0x41c6ce57 ^ content.length;
  for (let i = 0; i < content.length; i++) {
    const ch = content.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

interface BrowserSheetRecord {
  rel_path: string;
  body_markdown: string;
  metadata: SheetMetadata;
  frontmatter_malformed: boolean;
  is_cloud_placeholder: boolean;
  modified_ms: number;
}

let browserRootPath = '/Demo/Manuscript';
let browserFolders = new Set<string>(['', 'Act 1', 'Act 1/Scenes', 'Research']);
let browserSheets: BrowserSheetRecord[] = [
  {
    rel_path: 'Act 1/Scenes/01-arrival.md',
    body_markdown:
      '# Arrival at the Station\n\nRain traced silver lines across the compartment glass as the night train slowed into the platform.\n\nElena checked her notebook one last time before stepping into the cold air.',
    metadata: {
      goal: 1200,
      keywords: ['act-1', 'draft'],
      synopsis: 'Elena arrives at the coastal station with her manuscript.',
      status: 'draft',
    },
    frontmatter_malformed: false,
    is_cloud_placeholder: false,
    modified_ms: Date.now() - 3600_000,
  },
  {
    rel_path: 'Act 1/Scenes/02-harbor.md',
    body_markdown:
      '# Harbor Lights\n\nBeyond the breakwater, the foghorn sounded twice over the empty quay.',
    metadata: {
      goal: 800,
      keywords: ['act-1', 'revision'],
      status: 'revision',
    },
    frontmatter_malformed: false,
    is_cloud_placeholder: false,
    modified_ms: Date.now() - 1800_000,
  },
  {
    rel_path: 'Research/notes.md',
    body_markdown: '# Historical Notes\n\nRailway timetables from 1924 and coastal tide charts.',
    metadata: {
      keywords: ['research'],
    },
    frontmatter_malformed: false,
    is_cloud_placeholder: false,
    modified_ms: Date.now() - 900_000,
  },
];

const browserDeltaListeners = new Set<(event: WorkspaceDeltaEvent) => void>();
const browserConflictListeners = new Set<(event: ConflictResolvedEvent) => void>();
const browserExportProgressListeners = new Set<(event: ExportProgressEvent) => void>();
const browserImportProgressListeners = new Set<(event: ImportProgressEvent) => void>();
const browserPersonalWords = new Set<string>();
let browserBackups: BackupEntry[] = [];
const browserOrderByFolder = new Map<string, string[]>();
let browserSavedFilters: SavedSmartFilter[] = [];
let browserSortRules: Record<string, SortRuleKind> = {};
const browserNotesByPath = new Map<string, string>();
const browserSnapshotsByPath = new Map<string, Array<{ entry: SnapshotEntry; text: string }>>();
let browserDarlings: DarlingEntry[] = [];
let browserTodayWords = 0;

function summarizeBrowserSheet(rec: BrowserSheetRecord): SheetSummary {
  const parts = rec.rel_path.split('/');
  const file_name = parts[parts.length - 1] ?? rec.rel_path;
  const folder_rel_path = parts.slice(0, -1).join('/');
  const headingMatch = rec.body_markdown.match(/^#+\s+(.+)$/m);
  const title = headingMatch
    ? headingMatch[1].trim()
    : file_name.replace(/\.(md|markdown)$/i, '');
  const plain = rec.body_markdown
    .replace(/^#+\s+.+$/m, '')
    .replace(/[*_`>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const excerpt = plain.length > 160 ? `${plain.slice(0, 159)}…` : plain;
  const words = rec.body_markdown.trim() ? rec.body_markdown.trim().split(/\s+/).length : 0;

  return {
    rel_path: rec.rel_path,
    folder_rel_path,
    file_name,
    title,
    excerpt,
    word_count: rec.is_cloud_placeholder ? 0 : words,
    char_count: rec.is_cloud_placeholder ? 0 : rec.body_markdown.length,
    modified_ms: rec.modified_ms,
    metadata: rec.metadata,
    frontmatter_malformed: rec.frontmatter_malformed,
    is_cloud_placeholder: rec.is_cloud_placeholder,
  };
}

function buildBrowserSnapshot(rootPath: string): WorkspaceSnapshot {
  const sheets = browserSheets
    .map(summarizeBrowserSheet)
    .sort((a, b) => a.rel_path.localeCompare(b.rel_path, undefined, { numeric: true }));

  const buildNode = (relPath: string, name: string): FolderNode => {
    const directSheets = sheets.filter((s) => s.folder_rel_path === relPath);
    const childRelPaths = Array.from(browserFolders)
      .filter((f) => {
        if (!f) return false;
        const parent = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
        return parent === relPath;
      })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const children = childRelPaths.map((childRel) => {
      const childName = childRel.includes('/')
        ? childRel.slice(childRel.lastIndexOf('/') + 1)
        : childRel;
      return buildNode(childRel, childName);
    });

    const total_sheet_count =
      directSheets.length + children.reduce((acc, c) => acc + c.total_sheet_count, 0);

    return {
      rel_path: relPath,
      name,
      children,
      sheet_count: directSheets.length,
      total_sheet_count,
      loaded: true,
    };
  };

  const segments = rootPath.replace(/\\/g, '/').split('/').filter(Boolean);
  const rootName = segments[segments.length - 1] ?? 'Workspace';

  return {
    root_path: rootPath,
    root_name: rootName,
    tree: buildNode('', rootName),
    sheets,
  };
}

let browserMountedRootsList: Array<{ root_id: string; root_path: string; root_name: string }> = [];
let browserActiveRootId: string | null = null;

function browserRootIdFor(rootPath: string): string {
  return `r-${computeBrowserHash(rootPath.replace(/\\/g, '/').toLowerCase()).slice(0, 10)}`;
}

function scopeBrowserFolder(rootId: string, node: FolderNode): FolderNode {
  return {
    ...node,
    rel_path: `root::${rootId}::${node.rel_path}`,
    children: node.children.map((c) => scopeBrowserFolder(rootId, c)),
  };
}

function buildBrowserMountedSnapshot(entry: {
  root_id: string;
  root_path: string;
  root_name: string;
}): MountedWorkspaceSnapshot {
  const base = buildBrowserSnapshot(entry.root_path);
  return {
    root_id: entry.root_id,
    root_path: entry.root_path,
    root_name: entry.root_name,
    tree: scopeBrowserFolder(entry.root_id, base.tree),
    sheets: base.sheets.map((s) => ({
      ...s,
      rel_path: `root::${entry.root_id}::${s.rel_path}`,
      folder_rel_path: `root::${entry.root_id}::${s.folder_rel_path}`,
    })),
  };
}

function currentBrowserSession(): SessionRootsPayload {
  return {
    roots: browserMountedRootsList.map(buildBrowserMountedSnapshot),
    active_root_id: browserActiveRootId,
  };
}

function stripBrowserScope(rawRel: string): { rootId: string | null; innerRel: string } {
  if (!rawRel.startsWith('root::')) {
    return { rootId: null, innerRel: rawRel };
  }
  const rest = rawRel.slice('root::'.length);
  const sep = rest.indexOf('::');
  if (sep < 0) {
    return { rootId: null, innerRel: rawRel };
  }
  return {
    rootId: rest.slice(0, sep),
    innerRel: rest.slice(sep + 2),
  };
}

export interface ClioBridge {
  bootstrap(): Promise<IpcResult<BootstrapPayload, AppError>>;
  updateSettings(patch: SettingsPatch): Promise<IpcResult<UserSettings, AppError>>;
  pickWorkspaceFolder(): Promise<string | null>;
  openWorkspace(rootPath: string): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  mountFolder(rootPath: string): Promise<IpcResult<MountedWorkspacePayload, AppError>>;
  unmountFolder(rootId: string): Promise<IpcResult<SessionRootsPayload, AppError>>;
  listMounted(): Promise<IpcResult<SessionRootsPayload, AppError>>;
  loadFolder(folderRelPath: string, recursive: boolean): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  readSheetPreview(relPath: string): Promise<IpcResult<SheetPreview, AppError>>;
  readSheet(relPath: string): Promise<IpcResult<SheetDocument, AppError>>;
  saveSheet(
    relPath: string,
    bodyMarkdown: string,
    expectedHash: string,
  ): Promise<IpcResult<SheetSaveResult, AppError>>;
  createFolder(parentRelPath: string, name: string): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  createSheet(parentRelPath: string, name: string): Promise<IpcResult<CreateSheetResult, AppError>>;
  duplicateSheet(relPath: string): Promise<IpcResult<CreateSheetResult, AppError>>;
  createSheetAfter(
    parentRelPath: string,
    afterFileName: string,
    name: string,
  ): Promise<IpcResult<CreateSheetResult, AppError>>;
  renameItem(relPath: string, newName: string): Promise<IpcResult<RenameItemResult, AppError>>;
  trashItem(relPath: string): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  setFolderOrder(
    folderRelPath: string,
    orderedNames: string[],
  ): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  moveItem(
    sourceRelPath: string,
    targetFolderRelPath: string,
  ): Promise<IpcResult<MoveItemResult, AppError>>;
  getSortRules(): Promise<IpcResult<WorkspaceSortRules, AppError>>;
  setSortRule(
    folderRelPath: string,
    rule: SortRuleKind,
  ): Promise<IpcResult<WorkspaceSortRules, AppError>>;
  querySmartFilter(query: SmartFilterQuery): Promise<IpcResult<SheetSummary[], AppError>>;
  listSavedFilters(): Promise<IpcResult<SavedFiltersPayload, AppError>>;
  saveAllFilters(filters: SavedSmartFilter[]): Promise<IpcResult<SavedFiltersPayload, AppError>>;
  readSheetsBatch(relPaths: string[]): Promise<IpcResult<BatchSheetItem[], AppError>>;
  splitSheetAtOffset(
    relPath: string,
    markdownBefore: string,
    markdownAfter: string,
    expectedHash: string,
  ): Promise<IpcResult<SplitSheetResult, AppError>>;
  updateSheetMeta(
    relPath: string,
    patch: SheetMetaPatch,
  ): Promise<IpcResult<UpdateMetaResult, AppError>>;
  getDailyCounts(): Promise<IpcResult<DailyCountsPayload, AppError>>;
  getSheetNotes(relPath: string): Promise<IpcResult<string, AppError>>;
  saveSheetNotes(relPath: string, notes: string): Promise<IpcResult<string, AppError>>;
  listSnapshots(relPath: string): Promise<IpcResult<SnapshotEntry[], AppError>>;
  takeSnapshot(
    relPath: string,
    kind: SnapshotKind,
    label: string | null,
  ): Promise<IpcResult<SnapshotEntry, AppError>>;
  diffSnapshot(
    relPath: string,
    snapshotId: string,
  ): Promise<IpcResult<SnapshotDiffResult, AppError>>;
  restoreSnapshot(
    relPath: string,
    snapshotId: string,
  ): Promise<IpcResult<RestoreSnapshotResult, AppError>>;
  listDarlings(): Promise<IpcResult<DarlingsPayload, AppError>>;
  stashDarling(
    sourceRelPath: string,
    markdown: string,
  ): Promise<IpcResult<DarlingEntry, AppError>>;
  deleteDarling(id: string): Promise<IpcResult<DarlingsPayload, AppError>>;
  pickExportSavePath(
    defaultName: string,
    filterName: string,
    extensions: string[],
  ): Promise<string | null>;
  renderExportPreview(request: ExportRequest): Promise<IpcResult<ExportPreviewResult, AppError>>;
  writeExportFile(
    request: ExportRequest,
    outputPath: string,
  ): Promise<IpcResult<ExportWriteResult, AppError>>;
  onExportProgress(handler: (event: ExportProgressEvent) => void): Promise<() => void>;
  spellCheckSheet(
    relPath: string,
    lang?: string | null,
  ): Promise<IpcResult<SpellCheckResult, AppError>>;
  spellSuggest(word: string, lang?: string | null): Promise<IpcResult<string[], AppError>>;
  spellLearn(word: string): Promise<IpcResult<string[], AppError>>;
  spellListLanguages(): Promise<IpcResult<SpellLanguageInfo[], AppError>>;
  backupCreateNow(): Promise<IpcResult<BackupResult, AppError>>;
  backupRunDaily(): Promise<IpcResult<BackupResult | null, AppError>>;
  backupList(): Promise<IpcResult<BackupEntry[], AppError>>;
  pickManuscriptFiles(): Promise<string[] | null>;
  importNeoLibrary(
    sourceNeoDir: string,
    targetClioDir: string,
  ): Promise<IpcResult<ImportResult, AppError>>;
  importManuscriptFiles(
    sourcePaths: string[],
    targetFolderRelPath: string,
  ): Promise<IpcResult<ImportResult, AppError>>;
  onImportProgress(handler: (event: ImportProgressEvent) => void): Promise<() => void>;
  onWorkspaceDelta(handler: (event: WorkspaceDeltaEvent) => void): Promise<() => void>;
  onConflictResolved(handler: (event: ConflictResolvedEvent) => void): Promise<() => void>;
  onCloseRequested(handler: () => void): Promise<() => void>;
  minimizeWindow(): Promise<void>;
  toggleMaximizeWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  destroyWindow(): Promise<void>;
  startDraggingWindow(): Promise<void>;
}

export const clioBridge: ClioBridge = {
  async bootstrap() {
    if (isTauriRuntime()) {
      return commands.appBootstrap();
    }
    return {
      status: 'ok',
      data: {
        platform: detectBrowserPlatform(),
        app_version: '0.1.0',
        settings: {
          ...browserSettingsCache,
          layout: { ...browserSettingsCache.layout },
          editor: { ...browserSettingsCache.editor },
        },
        available_languages: FALLBACK_LANGUAGES,
        recovered_from_corrupt_config: false,
      },
    };
  },

  async updateSettings(patch: SettingsPatch) {
    if (isTauriRuntime()) {
      return commands.settingsUpdate(patch);
    }
    const nextRecent =
      patch.recent_workspaces !== undefined && patch.recent_workspaces !== null
        ? Array.from(
            new Set(
              patch.recent_workspaces.map((p) => p.trim()).filter(Boolean),
            ),
          ).slice(0, 10)
        : (browserSettingsCache.recent_workspaces ?? []);
    let nextLastWorkspace =
      patch.last_workspace_path !== undefined && patch.last_workspace_path !== null
        ? patch.last_workspace_path
        : browserSettingsCache.last_workspace_path;
    if (
      patch.recent_workspaces !== undefined &&
      patch.recent_workspaces !== null &&
      nextLastWorkspace &&
      !nextRecent.includes(nextLastWorkspace)
    ) {
      nextLastWorkspace = null;
    }

    browserSettingsCache = {
      ...browserSettingsCache,
      theme: patch.theme ?? browserSettingsCache.theme,
      ui_language: patch.ui_language ?? browserSettingsCache.ui_language,
      layout: patch.layout ?? browserSettingsCache.layout,
      last_workspace_path: nextLastWorkspace,
      recent_workspaces: nextRecent,
      editor: patch.editor ?? browserSettingsCache.editor,
      ui_zoom_pct:
        patch.ui_zoom_pct != null
          ? Math.max(85, Math.min(135, Math.round(patch.ui_zoom_pct)))
          : browserSettingsCache.ui_zoom_pct,
      editor_zoom_pct:
        patch.editor_zoom_pct != null
          ? Math.max(75, Math.min(180, Math.round(patch.editor_zoom_pct)))
          : browserSettingsCache.editor_zoom_pct,
      spell_language:
        patch.spell_language !== undefined
          ? patch.spell_language || null
          : browserSettingsCache.spell_language,
      backup_enabled_workspaces:
        patch.backup_enabled_workspaces !== undefined && patch.backup_enabled_workspaces !== null
          ? patch.backup_enabled_workspaces
          : browserSettingsCache.backup_enabled_workspaces,
      hide_empty_folders:
        patch.hide_empty_folders !== undefined && patch.hide_empty_folders !== null
          ? patch.hide_empty_folders
          : browserSettingsCache.hide_empty_folders,
    };
    return { status: 'ok', data: browserSettingsCache };
  },

  async pickWorkspaceFolder() {
    if (isTauriRuntime()) {
      const selected = await openDialog({
        directory: true,
        multiple: false,
      });
      if (typeof selected === 'string') {
        return selected;
      }
      return null;
    }
    return browserRootPath;
  },

  async openWorkspace(rootPath: string) {
    if (isTauriRuntime()) {
      return commands.workspaceOpen(rootPath);
    }
    browserRootPath = rootPath;
    const segments = rootPath.replace(/\\/g, '/').split('/').filter(Boolean);
    const rootName = segments[segments.length - 1] ?? 'Workspace';
    const rootId = browserRootIdFor(rootPath);
    browserMountedRootsList = [{ root_id: rootId, root_path: rootPath, root_name: rootName }];
    browserActiveRootId = rootId;
    const nextRecents = [
      rootPath,
      ...(browserSettingsCache.recent_workspaces ?? []).filter((p) => p !== rootPath),
    ].slice(0, 10);
    browserSettingsCache = {
      ...browserSettingsCache,
      last_workspace_path: rootPath,
      recent_workspaces: nextRecents,
    };
    return { status: 'ok', data: buildBrowserSnapshot(rootPath) };
  },

  async mountFolder(rootPath: string) {
    if (isTauriRuntime()) {
      return commands.workspaceMountFolder(rootPath);
    }
    const cleanNorm = rootPath.replace(/\\/g, '/').replace(/\/+$/, '');
    const existing = browserMountedRootsList.find((r) => {
      const rn = r.root_path.replace(/\\/g, '/').replace(/\/+$/, '');
      return rn === cleanNorm;
    });
    if (existing) {
      browserActiveRootId = existing.root_id;
      return {
        status: 'ok',
        data: {
          root_id: existing.root_id,
          status: 'already_mounted',
          conflict_root_name: existing.root_name,
          session: currentBrowserSession(),
        },
      };
    }
    const overlapping = browserMountedRootsList.find((r) => {
      const rn = r.root_path.replace(/\\/g, '/').replace(/\/+$/, '');
      return cleanNorm.startsWith(`${rn}/`) || rn.startsWith(`${cleanNorm}/`);
    });
    if (overlapping) {
      return {
        status: 'ok',
        data: {
          root_id: overlapping.root_id,
          status: 'overlaps_existing',
          conflict_root_name: overlapping.root_name,
          session: currentBrowserSession(),
        },
      };
    }
    const segments = cleanNorm.split('/').filter(Boolean);
    const rootName = segments[segments.length - 1] ?? 'Workspace';
    const rootId = browserRootIdFor(rootPath);
    browserMountedRootsList = [
      ...browserMountedRootsList,
      { root_id: rootId, root_path: rootPath, root_name: rootName },
    ];
    browserActiveRootId = rootId;
    const nextRecents = [
      rootPath,
      ...(browserSettingsCache.recent_workspaces ?? []).filter((p) => p !== rootPath),
    ].slice(0, 10);
    browserSettingsCache = {
      ...browserSettingsCache,
      recent_workspaces: nextRecents,
    };
    return {
      status: 'ok',
      data: {
        root_id: rootId,
        status: 'mounted',
        conflict_root_name: null,
        session: currentBrowserSession(),
      },
    };
  },

  async unmountFolder(rootId: string) {
    if (isTauriRuntime()) {
      return commands.workspaceUnmountFolder(rootId);
    }
    if (rootId === 'solo' && browserMountedRootsList.length === 1) {
      browserMountedRootsList = [];
      browserActiveRootId = null;
    } else {
      browserMountedRootsList = browserMountedRootsList.filter((r) => r.root_id !== rootId);
      if (browserActiveRootId === rootId) {
        browserActiveRootId = browserMountedRootsList[0]?.root_id ?? null;
      }
    }
    return { status: 'ok', data: currentBrowserSession() };
  },

  async listMounted() {
    if (isTauriRuntime()) {
      return commands.workspaceListMounted();
    }
    return { status: 'ok', data: currentBrowserSession() };
  },

  async loadFolder(folderRelPath: string, recursive: boolean) {
    if (isTauriRuntime()) {
      return commands.workspaceLoadFolder(folderRelPath, recursive);
    }
    const { rootId } = stripBrowserScope(folderRelPath);
    if (rootId) {
      const found = browserMountedRootsList.find((r) => r.root_id === rootId);
      if (found) {
        const mountedSnap = buildBrowserMountedSnapshot(found);
        return {
          status: 'ok',
          data: {
            root_path: mountedSnap.root_path,
            root_name: mountedSnap.root_name,
            tree: mountedSnap.tree,
            sheets: mountedSnap.sheets,
          },
        };
      }
    }
    return { status: 'ok', data: buildBrowserSnapshot(browserRootPath) };
  },

  async readSheetPreview(relPath: string) {
    if (isTauriRuntime()) {
      return commands.sheetReadPreview(relPath);
    }
    const found = browserSheets.find((s) => s.rel_path === relPath);
    if (!found) {
      return {
        status: 'error',
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io',
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    if (found.is_cloud_placeholder) {
      return {
        status: 'error',
        error: {
          code: 'SYNC_CLOUD_PLACEHOLDER',
          category: 'sync',
          message: `Sheet is a cloud placeholder: ${relPath}`,
          user_key: 'This file is stored in the cloud and not yet downloaded locally',
          recoverable: true,
        },
      };
    }
    return {
      status: 'ok',
      data: {
        summary: summarizeBrowserSheet(found),
        body_markdown: found.body_markdown,
      },
    };
  },

  async readSheet(relPath: string) {
    if (isTauriRuntime()) {
      return commands.sheetRead(relPath);
    }
    const { rootId, innerRel } = stripBrowserScope(relPath);
    const found = browserSheets.find((s) => s.rel_path === innerRel);
    if (!found) {
      return {
        status: 'error',
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io',
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    if (found.is_cloud_placeholder) {
      return {
        status: 'error',
        error: {
          code: 'SYNC_CLOUD_PLACEHOLDER',
          category: 'sync',
          message: `Sheet is a cloud placeholder: ${relPath}`,
          user_key: 'This file is stored in the cloud and not yet downloaded locally',
          recoverable: true,
        },
      };
    }
    const baseSummary = summarizeBrowserSheet(found);
    const summary = rootId
      ? {
          ...baseSummary,
          rel_path: `root::${rootId}::${baseSummary.rel_path}`,
          folder_rel_path: `root::${rootId}::${baseSummary.folder_rel_path}`,
        }
      : baseSummary;
    return {
      status: 'ok',
      data: {
        summary,
        body_markdown: found.body_markdown,
        disk_hash: computeBrowserHash(found.body_markdown),
        read_only: found.frontmatter_malformed,
      },
    };
  },

  async saveSheet(relPath: string, bodyMarkdown: string, expectedHash: string) {
    if (isTauriRuntime()) {
      return commands.sheetSave(relPath, bodyMarkdown, expectedHash);
    }
    const { rootId, innerRel } = stripBrowserScope(relPath);
    const idx = browserSheets.findIndex((s) => s.rel_path === innerRel);
    if (idx < 0) {
      return {
        status: 'error',
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io',
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    const current = browserSheets[idx];
    if (current.frontmatter_malformed) {
      return {
        status: 'error',
        error: {
          code: 'METADATA_YAML_INVALID',
          category: 'metadata',
          message: `Malformed YAML in ${relPath}`,
          user_key: 'YAML metadata header is malformed — file preserved intact',
          recoverable: true,
        },
      };
    }

    const currentHash = computeBrowserHash(current.body_markdown);
    let outcome: SheetSaveOutcome = 'saved';
    let conflictRelPath: string | null = null;

    if (expectedHash && currentHash !== expectedHash && current.body_markdown !== bodyMarkdown) {
      const stem = relPath.replace(/\.(md|markdown)$/i, '');
      conflictRelPath = `${stem} (conflicto ${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}).md`;
      browserSheets = [
        ...browserSheets,
        {
          ...current,
          rel_path: conflictRelPath,
          modified_ms: Date.now(),
        },
      ];
      outcome = 'conflict_resolved';
      const conflictName = conflictRelPath.split('/').pop() ?? conflictRelPath;
      for (const listener of browserConflictListeners) {
        listener({
          original_rel_path: relPath,
          conflict_rel_path: conflictRelPath,
          conflict_file_name: conflictName,
        });
      }
    }

    browserSheets[idx] = {
      ...current,
      body_markdown: bodyMarkdown,
      modified_ms: Date.now(),
    };
    const baseSummary = summarizeBrowserSheet(browserSheets[idx]);
    const summary = rootId
      ? {
          ...baseSummary,
          rel_path: `root::${rootId}::${baseSummary.rel_path}`,
          folder_rel_path: `root::${rootId}::${baseSummary.folder_rel_path}`,
        }
      : baseSummary;
    const snap = buildBrowserSnapshot(browserRootPath);
    return {
      status: 'ok',
      data: {
        outcome,
        new_hash: computeBrowserHash(bodyMarkdown),
        summary,
        snapshot: rootId
          ? {
              ...snap,
              tree: scopeBrowserFolder(rootId, snap.tree),
              sheets: snap.sheets.map((s) => ({
                ...s,
                rel_path: `root::${rootId}::${s.rel_path}`,
                folder_rel_path: `root::${rootId}::${s.folder_rel_path}`,
              })),
            }
          : snap,
        conflict_rel_path: conflictRelPath,
      },
    };
  },

  async createFolder(parentRelPath: string, name: string) {
    if (isTauriRuntime()) {
      return commands.fsCreateFolder(parentRelPath, name);
    }
    const trimmed = name.trim();
    if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
      return {
        status: 'error',
        error: {
          code: 'SECURITY_INVALID_PATH',
          category: 'security',
          message: `Invalid folder name: ${name}`,
          user_key: 'Invalid setting identifier',
          recoverable: true,
        },
      };
    }
    const rel = parentRelPath ? `${parentRelPath}/${trimmed}` : trimmed;
    if (browserFolders.has(rel)) {
      return {
        status: 'error',
        error: {
          code: 'IO_ALREADY_EXISTS',
          category: 'io',
          message: `Folder already exists: ${rel}`,
          user_key: 'An item with that name already exists',
          recoverable: true,
        },
      };
    }
    browserFolders.add(rel);
    return { status: 'ok', data: buildBrowserSnapshot(browserRootPath) };
  },

  async createSheet(parentRelPath: string, name: string) {
    if (isTauriRuntime()) {
      return commands.fsCreateSheet(parentRelPath, name);
    }
    const trimmed = name.trim();
    if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
      return {
        status: 'error',
        error: {
          code: 'SECURITY_INVALID_PATH',
          category: 'security',
          message: `Invalid sheet name: ${name}`,
          user_key: 'Invalid setting identifier',
          recoverable: true,
        },
      };
    }
    const fileName = /\.(md|markdown)$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
    const rel = parentRelPath ? `${parentRelPath}/${fileName}` : fileName;
    if (browserSheets.some((s) => s.rel_path === rel)) {
      return {
        status: 'error',
        error: {
          code: 'IO_ALREADY_EXISTS',
          category: 'io',
          message: `Sheet already exists: ${rel}`,
          user_key: 'An item with that name already exists',
          recoverable: true,
        },
      };
    }
    const stem = fileName.replace(/\.(md|markdown)$/i, '');
    browserSheets = [
      ...browserSheets,
      {
        rel_path: rel,
        body_markdown: `# ${stem}\n\n`,
        metadata: {},
        frontmatter_malformed: false,
        is_cloud_placeholder: false,
        modified_ms: Date.now(),
      },
    ];
    return {
      status: 'ok',
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        created_rel_path: rel,
      },
    };
  },

  async duplicateSheet(relPath: string) {
    if (isTauriRuntime()) {
      return commands.fsDuplicateSheet(relPath);
    }
    const idx = browserSheets.findIndex((s) => s.rel_path === relPath);
    if (idx < 0) {
      return {
        status: 'error',
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io',
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    const source = browserSheets[idx];
    if (source.frontmatter_malformed) {
      return {
        status: 'error',
        error: {
          code: 'METADATA_YAML_INVALID',
          category: 'metadata' as const,
          message: `Malformed YAML frontmatter in ${relPath}`,
          user_key: 'YAML metadata header is malformed — file preserved intact',
          recoverable: true,
        },
      };
    }
    const slashIdx = relPath.lastIndexOf('/');
    const parent = slashIdx >= 0 ? relPath.slice(0, slashIdx) : '';
    const fileName = slashIdx >= 0 ? relPath.slice(slashIdx + 1) : relPath;
    const extIdx = fileName.lastIndexOf('.');
    const stem = extIdx > 0 ? fileName.slice(0, extIdx) : fileName;
    const ext = extIdx > 0 ? fileName.slice(extIdx) : '.md';
    let copyName = `${stem} (copia)${ext}`;
    let copyRel = parent ? `${parent}/${copyName}` : copyName;
    let suffix = 2;
    while (browserSheets.some((s) => s.rel_path === copyRel)) {
      copyName = `${stem} (copia ${suffix})${ext}`;
      copyRel = parent ? `${parent}/${copyName}` : copyName;
      suffix += 1;
    }
    const cloned = {
      ...source,
      rel_path: copyRel,
      modified_ms: Date.now(),
      metadata: { ...source.metadata },
    };
    browserSheets = [
      ...browserSheets.slice(0, idx + 1),
      cloned,
      ...browserSheets.slice(idx + 1),
    ];
    return {
      status: 'ok',
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        created_rel_path: copyRel,
      },
    };
  },

  async createSheetAfter(parentRelPath: string, afterFileName: string, name: string) {
    if (isTauriRuntime()) {
      return commands.fsCreateSheetAfter(parentRelPath, afterFileName, name);
    }
    const trimmed = name.trim();
    if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
      return {
        status: 'error',
        error: {
          code: 'SECURITY_INVALID_PATH',
          category: 'security',
          message: `Invalid sheet name: ${name}`,
          user_key: 'Invalid setting identifier',
          recoverable: true,
        },
      };
    }
    const stem = trimmed.replace(/\.(md|markdown)$/i, '');
    let fileName = `${stem}.md`;
    let rel = parentRelPath ? `${parentRelPath}/${fileName}` : fileName;
    let suffix = 2;
    while (browserSheets.some((s) => s.rel_path === rel)) {
      fileName = `${stem} (${suffix}).md`;
      rel = parentRelPath ? `${parentRelPath}/${fileName}` : fileName;
      suffix += 1;
    }
    const entry = {
      rel_path: rel,
      body_markdown: `# ${stem}\n\n`,
      metadata: {},
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
      modified_ms: Date.now(),
    };
    const afterRel = parentRelPath ? `${parentRelPath}/${afterFileName}` : afterFileName;
    const afterIdx = browserSheets.findIndex((s) => s.rel_path === afterRel);
    if (afterIdx >= 0) {
      browserSheets = [
        ...browserSheets.slice(0, afterIdx + 1),
        entry,
        ...browserSheets.slice(afterIdx + 1),
      ];
    } else {
      browserSheets = [...browserSheets, entry];
    }
    return {
      status: 'ok',
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        created_rel_path: rel,
      },
    };
  },

  async renameItem(relPath: string, newName: string) {
    if (isTauriRuntime()) {
      return commands.fsRenameItem(relPath, newName);
    }
    const trimmed = newName.trim();
    const parent = relPath.includes('/') ? relPath.slice(0, relPath.lastIndexOf('/')) : '';
    const sheetIdx = browserSheets.findIndex((s) => s.rel_path === relPath);
    if (sheetIdx >= 0) {
      const fileName = /\.(md|markdown)$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
      const nextRel = parent ? `${parent}/${fileName}` : fileName;
      if (browserSheets.some((s) => s.rel_path === nextRel)) {
        return {
          status: 'error',
          error: {
            code: 'IO_ALREADY_EXISTS',
            category: 'io',
            message: `Target exists: ${nextRel}`,
            user_key: 'An item with that name already exists',
            recoverable: true,
          },
        };
      }
      browserSheets[sheetIdx] = { ...browserSheets[sheetIdx], rel_path: nextRel };
      return {
        status: 'ok',
        data: { snapshot: buildBrowserSnapshot(browserRootPath), new_rel_path: nextRel },
      };
    }
    const nextFolder = parent ? `${parent}/${trimmed}` : trimmed;
    const updatedFolders = new Set<string>();
    for (const f of browserFolders) {
      if (f === relPath) updatedFolders.add(nextFolder);
      else if (f.startsWith(`${relPath}/`)) updatedFolders.add(`${nextFolder}${f.slice(relPath.length)}`);
      else updatedFolders.add(f);
    }
    browserFolders = updatedFolders;
    browserSheets = browserSheets.map((s) =>
      s.rel_path.startsWith(`${relPath}/`)
        ? { ...s, rel_path: `${nextFolder}${s.rel_path.slice(relPath.length)}` }
        : s,
    );
    return {
      status: 'ok',
      data: { snapshot: buildBrowserSnapshot(browserRootPath), new_rel_path: nextFolder },
    };
  },

  async trashItem(relPath: string) {
    if (isTauriRuntime()) {
      return commands.fsTrashItem(relPath);
    }
    browserFolders.delete(relPath);
    for (const f of Array.from(browserFolders)) {
      if (f.startsWith(`${relPath}/`)) browserFolders.delete(f);
    }
    browserSheets = browserSheets.filter(
      (s) => s.rel_path !== relPath && !s.rel_path.startsWith(`${relPath}/`),
    );
    return { status: 'ok', data: buildBrowserSnapshot(browserRootPath) };
  },

  async setFolderOrder(folderRelPath: string, orderedNames: string[]) {
    if (isTauriRuntime()) {
      return commands.folderSetOrder(folderRelPath, orderedNames);
    }
    browserOrderByFolder.set(folderRelPath, [...orderedNames]);
    const pos = new Map(orderedNames.map((n, idx) => [n, idx]));
    browserSheets.sort((a, b) => {
      const aFolder = a.rel_path.includes('/') ? a.rel_path.slice(0, a.rel_path.lastIndexOf('/')) : '';
      const bFolder = b.rel_path.includes('/') ? b.rel_path.slice(0, b.rel_path.lastIndexOf('/')) : '';
      if (aFolder === folderRelPath && bFolder === folderRelPath) {
        const aName = a.rel_path.split('/').pop() ?? a.rel_path;
        const bName = b.rel_path.split('/').pop() ?? b.rel_path;
        const pa = pos.get(aName) ?? Number.MAX_SAFE_INTEGER;
        const pb = pos.get(bName) ?? Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      return 0;
    });
    return { status: 'ok' as const, data: buildBrowserSnapshot(browserRootPath) };
  },

  async moveItem(sourceRelPath: string, targetFolderRelPath: string) {
    if (isTauriRuntime()) {
      return commands.fsMoveItem(sourceRelPath, targetFolderRelPath);
    }
    const idx = browserSheets.findIndex((s) => s.rel_path === sourceRelPath);
    if (idx < 0) {
      return {
        status: 'error' as const,
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io' as const,
          message: `Sheet not found: ${sourceRelPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    const origName = sourceRelPath.split('/').pop() ?? sourceRelPath;
    const dot = origName.lastIndexOf('.');
    const stem = dot > 0 ? origName.slice(0, dot) : origName;
    const ext = dot > 0 ? origName.slice(dot) : '.md';
    let destName = origName;
    let candidate = targetFolderRelPath ? `${targetFolderRelPath}/${destName}` : destName;
    let renamed = false;
    let suffix = 2;
    while (browserSheets.some((s, i) => i !== idx && s.rel_path === candidate)) {
      renamed = true;
      destName = `${stem} (${suffix})${ext}`;
      candidate = targetFolderRelPath ? `${targetFolderRelPath}/${destName}` : destName;
      suffix += 1;
    }
    browserSheets[idx] = { ...browserSheets[idx], rel_path: candidate };
    return {
      status: 'ok' as const,
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        new_rel_path: candidate,
        renamed_on_collision: renamed,
      },
    };
  },

  async getSortRules() {
    if (isTauriRuntime()) {
      return commands.sortRulesGet();
    }
    return { status: 'ok' as const, data: { rules: { ...browserSortRules } } };
  },

  async setSortRule(folderRelPath: string, rule: SortRuleKind) {
    if (isTauriRuntime()) {
      return commands.sortRuleSet(folderRelPath, rule);
    }
    if (rule === 'manual') {
      delete browserSortRules[folderRelPath];
    } else {
      browserSortRules[folderRelPath] = rule;
    }
    return { status: 'ok' as const, data: { rules: { ...browserSortRules } } };
  },

  async querySmartFilter(query: SmartFilterQuery) {
    if (isTauriRuntime()) {
      return commands.indexQueryFilter(query);
    }
    const summaries = browserSheets.map(summarizeBrowserSheet);
    const kws = (query.keywords ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean);
    const textNeedle = query.text?.trim().toLowerCase() || null;
    const statusNeedle = query.status?.trim().toLowerCase() || null;
    const minMs =
      query.modified_within_days != null
        ? Date.now() - query.modified_within_days * 86_400_000
        : null;
    const matched = summaries.filter((s) => {
      if (kws.length > 0) {
        const sKws = (s.metadata.keywords ?? []).map((k) => k.trim().toLowerCase());
        const ok =
          query.keyword_mode === 'all'
            ? kws.every((k) => sKws.includes(k))
            : query.keyword_mode === 'any'
              ? kws.some((k) => sKws.includes(k))
              : kws.every((k) => !sKws.includes(k));
        if (!ok) return false;
      }
      if (textNeedle) {
        const hay = `${s.title} ${s.excerpt} ${s.file_name}`.toLowerCase();
        if (!hay.includes(textNeedle)) return false;
      }
      if (statusNeedle) {
        if ((s.metadata.status ?? '').trim().toLowerCase() !== statusNeedle) return false;
      }
      if (query.goal_state === 'pending') {
        const g = s.metadata.goal ?? 0;
        if (g <= 0 || s.word_count >= g) return false;
      } else if (query.goal_state === 'met') {
        const g = s.metadata.goal ?? 0;
        if (g <= 0 || s.word_count < g) return false;
      }
      if (minMs !== null && s.modified_ms < minMs) return false;
      return true;
    });
    return { status: 'ok' as const, data: matched };
  },

  async listSavedFilters() {
    if (isTauriRuntime()) {
      return commands.filtersList();
    }
    return {
      status: 'ok' as const,
      data: { filters: [...browserSavedFilters], recovered_from_corruption: false },
    };
  },

  async saveAllFilters(filters: SavedSmartFilter[]) {
    if (isTauriRuntime()) {
      return commands.filtersSaveAll(filters);
    }
    browserSavedFilters = [...filters];
    return {
      status: 'ok' as const,
      data: { filters: [...browserSavedFilters], recovered_from_corruption: false },
    };
  },

  async readSheetsBatch(relPaths: string[]) {
    if (isTauriRuntime()) {
      return commands.sheetsReadBatch(relPaths);
    }
    const items: BatchSheetItem[] = [];
    for (const rel of relPaths) {
      const res = await this.readSheet(rel);
      if (res.status === 'ok') {
        items.push({ rel_path: rel, document: res.data, error: null });
      } else {
        items.push({ rel_path: rel, document: null, error: res.error });
      }
    }
    return { status: 'ok' as const, data: items };
  },

  async splitSheetAtOffset(
    relPath: string,
    markdownBefore: string,
    markdownAfter: string,
    expectedHash: string,
  ) {
    if (isTauriRuntime()) {
      return commands.sheetSplitAtOffset(relPath, markdownBefore, markdownAfter, expectedHash);
    }
    if (!markdownBefore.trim() || !markdownAfter.trim()) {
      return {
        status: 'error' as const,
        error: {
          code: 'SECURITY_INVALID_PATH',
          category: 'security' as const,
          message: 'Cannot split empty half',
          user_key: 'Invalid setting identifier',
          recoverable: true,
        },
      };
    }
    const saveRes = await this.saveSheet(relPath, markdownBefore, expectedHash);
    if (saveRes.status === 'error') return saveRes;

    const folder = relPath.includes('/') ? relPath.slice(0, relPath.lastIndexOf('/')) : '';
    const fileName = relPath.split('/').pop() ?? relPath;
    const stem = fileName.replace(/\.(md|markdown)$/i, '');
    const firstNonEmpty = markdownAfter
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    const headingName =
      firstNonEmpty && firstNonEmpty.startsWith('#')
        ? firstNonEmpty.replace(/^#+\s*/, '').replace(/[\\/:*?"<>|]/g, '').trim()
        : '';
    const base = headingName || `${stem} (parte 2)`;
    let newName = `${base}.md`;
    let newRel = folder ? `${folder}/${newName}` : newName;
    let suffix = 2;
    while (browserSheets.some((s) => s.rel_path === newRel)) {
      newName = `${base} (${suffix}).md`;
      newRel = folder ? `${folder}/${newName}` : newName;
      suffix += 1;
    }
    const newRec: BrowserSheetRecord = {
      rel_path: newRel,
      body_markdown: markdownAfter,
      metadata: { keywords: [] },
      frontmatter_malformed: false,
      is_cloud_placeholder: false,
      modified_ms: Date.now(),
    };
    const origIdx = browserSheets.findIndex((s) => s.rel_path === relPath);
    browserSheets.splice(origIdx + 1, 0, newRec);
    const newDocRes = await this.readSheet(newRel);
    if (newDocRes.status === 'error') return newDocRes;
    return {
      status: 'ok' as const,
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        original_save: saveRes.data,
        new_sheet_document: newDocRes.data,
      },
    };
  },

  async updateSheetMeta(relPath: string, patch: SheetMetaPatch) {
    if (isTauriRuntime()) {
      return commands.sheetUpdateMeta(relPath, patch);
    }
    const rec = browserSheets.find((s) => s.rel_path === relPath);
    if (!rec) {
      return {
        status: 'error' as const,
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io' as const,
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    if (rec.frontmatter_malformed) {
      return {
        status: 'error' as const,
        error: {
          code: 'METADATA_YAML_INVALID',
          category: 'metadata' as const,
          message: 'YAML malformed',
          user_key: 'YAML metadata header is malformed — file preserved intact',
          recoverable: true,
        },
      };
    }
    const nextMeta = { ...rec.metadata };
    if (patch.clear_goal) nextMeta.goal = null;
    else if (patch.goal != null) nextMeta.goal = patch.goal;
    if (patch.keywords != null) nextMeta.keywords = patch.keywords;
    if (patch.clear_synopsis) nextMeta.synopsis = null;
    else if (patch.synopsis != null) nextMeta.synopsis = patch.synopsis;
    if (patch.clear_status) nextMeta.status = null;
    else if (patch.status != null) nextMeta.status = patch.status;
    if (patch.clear_bibliography) nextMeta.bibliography = null;
    else if (patch.bibliography != null) nextMeta.bibliography = patch.bibliography;
    if (patch.clear_csl_style) nextMeta.csl_style = null;
    else if (patch.csl_style != null) nextMeta.csl_style = patch.csl_style;

    rec.metadata = nextMeta;
    const summary = summarizeBrowserSheet(rec);
    return {
      status: 'ok' as const,
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        summary,
        new_hash: computeBrowserHash(rec.body_markdown + JSON.stringify(rec.metadata)),
      },
    };
  },

  async getDailyCounts() {
    if (isTauriRuntime()) {
      return commands.dailyCountsGet();
    }
    const today = new Date().toISOString().slice(0, 10);
    return {
      status: 'ok' as const,
      data: {
        entries: browserTodayWords > 0 ? [{ date: today, net_words: browserTodayWords }] : [],
        today_words: browserTodayWords,
        streak_days: browserTodayWords > 0 ? 1 : 0,
      },
    };
  },

  async getSheetNotes(relPath: string) {
    if (isTauriRuntime()) {
      return commands.sheetNotesGet(relPath);
    }
    return { status: 'ok' as const, data: browserNotesByPath.get(relPath) ?? '' };
  },

  async saveSheetNotes(relPath: string, notes: string) {
    if (isTauriRuntime()) {
      return commands.sheetNotesSave(relPath, notes);
    }
    browserNotesByPath.set(relPath, notes);
    return { status: 'ok' as const, data: notes };
  },

  async listSnapshots(relPath: string) {
    if (isTauriRuntime()) {
      return commands.snapshotList(relPath);
    }
    const list = browserSnapshotsByPath.get(relPath) ?? [];
    return { status: 'ok' as const, data: [...list].reverse().map((x) => x.entry) };
  },

  async takeSnapshot(relPath: string, kind: SnapshotKind, label: string | null) {
    if (isTauriRuntime()) {
      return commands.snapshotTake(relPath, kind, label);
    }
    const rec = browserSheets.find((s) => s.rel_path === relPath);
    const text = rec?.body_markdown ?? '';
    const entry: SnapshotEntry = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at_utc: new Date().toISOString(),
      kind,
      label,
      word_count: text.trim() ? text.trim().split(/\s+/).length : 0,
    };
    const arr = browserSnapshotsByPath.get(relPath) ?? [];
    arr.push({ entry, text });
    browserSnapshotsByPath.set(relPath, arr);
    return { status: 'ok' as const, data: entry };
  },

  async diffSnapshot(relPath: string, snapshotId: string) {
    if (isTauriRuntime()) {
      return commands.snapshotDiff(relPath, snapshotId);
    }
    const rec = browserSheets.find((s) => s.rel_path === relPath);
    const found = (browserSnapshotsByPath.get(relPath) ?? []).find((x) => x.entry.id === snapshotId);
    const snapText = found?.text ?? '';
    const curText = rec?.body_markdown ?? '';
    return {
      status: 'ok' as const,
      data: {
        snapshot_id: snapshotId,
        snapshot_text: snapText,
        current_text: curText,
        segments: [
          { kind: 'delete' as const, text: snapText },
          { kind: 'insert' as const, text: curText },
        ],
        added_words: curText.trim() ? curText.trim().split(/\s+/).length : 0,
        removed_words: snapText.trim() ? snapText.trim().split(/\s+/).length : 0,
      },
    };
  },

  async restoreSnapshot(relPath: string, snapshotId: string) {
    if (isTauriRuntime()) {
      return commands.snapshotRestore(relPath, snapshotId);
    }
    const backupRes = await this.takeSnapshot(relPath, 'pre_restore', 'Pre-restore backup');
    if (backupRes.status === 'error') return backupRes;
    const found = (browserSnapshotsByPath.get(relPath) ?? []).find((x) => x.entry.id === snapshotId);
    const rec = browserSheets.find((s) => s.rel_path === relPath);
    if (rec && found) {
      rec.body_markdown = found.text;
    }
    const docRes = await this.readSheet(relPath);
    if (docRes.status === 'error') return docRes;
    return {
      status: 'ok' as const,
      data: {
        snapshot: buildBrowserSnapshot(browserRootPath),
        document: docRes.data,
        backup_snapshot: backupRes.data,
      },
    };
  },

  async listDarlings() {
    if (isTauriRuntime()) {
      return commands.darlingsList();
    }
    return {
      status: 'ok' as const,
      data: { entries: [...browserDarlings], recovered_from_corruption: false },
    };
  },

  async stashDarling(sourceRelPath: string, markdown: string) {
    if (isTauriRuntime()) {
      return commands.darlingStash(sourceRelPath, markdown);
    }
    const entry: DarlingEntry = {
      id: `darling-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source_rel_path: sourceRelPath,
      markdown,
      created_at_utc: new Date().toISOString(),
    };
    browserDarlings = [entry, ...browserDarlings];
    return { status: 'ok' as const, data: entry };
  },

  async deleteDarling(id: string) {
    if (isTauriRuntime()) {
      return commands.darlingDelete(id);
    }
    browserDarlings = browserDarlings.filter((d) => d.id !== id);
    return {
      status: 'ok' as const,
      data: { entries: [...browserDarlings], recovered_from_corruption: false },
    };
  },

  async pickExportSavePath(defaultName: string, filterName: string, extensions: string[]) {
    if (isTauriRuntime()) {
      const selected = await saveDialog({
        defaultPath: defaultName,
        filters: extensions.length > 0 ? [{ name: filterName, extensions }] : undefined,
      });
      return typeof selected === 'string' ? selected : null;
    }
    return `/Demo/Exports/${defaultName}`;
  },

  async renderExportPreview(request: ExportRequest) {
    if (isTauriRuntime()) {
      return commands.exportRenderPreview(request);
    }
    const matching =
      request.scope_rel_paths.length > 0
        ? request.scope_rel_paths
            .map((p) => browserSheets.find((s) => s.rel_path === p))
            .filter((s): s is BrowserSheetRecord => Boolean(s))
        : browserSheets;
    if (matching.length === 0) {
      return {
        status: 'error' as const,
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io' as const,
          message: 'No sheets selected for export',
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    const clean = request.clean;
    const parts = matching.map((rec) => {
      let body = rec.body_markdown;
      if (clean?.strip_comments ?? true) {
        body = body.replace(/%%[\s\S]*?%%/g, '');
      }
      if (clean?.strip_inline_notes ?? true) {
        body = body.replace(/\{\+\+[\s\S]*?\+\+\}/g, '');
      }
      return body.trim();
    });
    const combined = parts.join(clean?.chapter_breaks ?? true ? '\n\n---\n\n' : '\n\n');
    const words = combined.trim() ? combined.trim().split(/\s+/).length : 0;
    const estimatedPages = Math.max(1, Math.ceil(words / 280));
    const escaped = combined
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const previewHtml =
      request.format === 'plain_text' ||
      request.format === 'markdown' ||
      request.format === 'text_bundle' ||
      request.format === 'text_pack'
        ? `<pre style="white-space:pre-wrap;font-family:monospace;font-size:12px;">${escaped}</pre>`
        : `<article data-style="${request.style_id}" data-paper="${request.paper_size}"><div>${escaped
            .split(/\n\n+/)
            .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
            .join('')}</div></article>`;
    return {
      status: 'ok' as const,
      data: {
        preview_html: previewHtml,
        copy_text: combined,
        word_count: words,
        estimated_pages: estimatedPages,
        warnings: [],
      },
    };
  },

  async writeExportFile(request: ExportRequest, outputPath: string) {
    if (isTauriRuntime()) {
      return commands.exportWriteFile(request, outputPath);
    }
    for (const listener of browserExportProgressListeners) {
      listener({ stage: 'assembling', percent: 25, detail: 'Assembling sheets' });
      listener({ stage: 'compiling', percent: 70, detail: `Compiling ${request.format}` });
      listener({ stage: 'done', percent: 100, detail: 'Export complete' });
    }
    const previewRes = await this.renderExportPreview(request);
    const wordCount = previewRes.status === 'ok' ? previewRes.data.word_count : 0;
    const pageCount = previewRes.status === 'ok' ? previewRes.data.estimated_pages : 1;
    const bytesWritten =
      previewRes.status === 'ok' ? previewRes.data.copy_text.length : 0;
    return {
      status: 'ok' as const,
      data: {
        output_path: outputPath,
        bytes_written: bytesWritten,
        word_count: wordCount,
        page_count: pageCount,
        used_pandoc: false,
        warnings: [],
      },
    };
  },

  async onExportProgress(handler: (event: ExportProgressEvent) => void) {
    if (isTauriRuntime()) {
      const unlisten = await events.exportProgressEvent.listen((ev) => {
        handler(ev.payload);
      });
      return unlisten;
    }
    browserExportProgressListeners.add(handler);
    return () => {
      browserExportProgressListeners.delete(handler);
    };
  },

  async spellCheckSheet(relPath: string, lang?: string | null) {
    if (isTauriRuntime()) {
      return commands.spellCheckSheet(relPath, lang ?? null);
    }
    const found = browserSheets.find((s) => s.rel_path === relPath);
    if (!found) {
      return {
        status: 'error' as const,
        error: {
          code: 'IO_NOT_FOUND',
          category: 'io' as const,
          message: `Sheet not found: ${relPath}`,
          user_key: 'Requested file or folder was not found',
          recoverable: true,
        },
      };
    }
    const issues: SpellIssue[] = [];
    const wordRe = /\b[\p{L}]{2,}\b/gu;
    let m: RegExpExecArray | null = wordRe.exec(found.body_markdown);
    while (m) {
      const w = m[0];
      if (/zz|xx|palbra|teh/i.test(w) && !browserPersonalWords.has(w.toLowerCase())) {
        issues.push({
          word: w,
          from_utf16: m.index,
          to_utf16: m.index + w.length,
          suggestions: w.toLowerCase() === 'palbra' ? ['palabra'] : [w.slice(0, -1)],
        });
      }
      m = wordRe.exec(found.body_markdown);
    }
    return {
      status: 'ok' as const,
      data: {
        lang: lang || browserSettingsCache.ui_language || 'en',
        dictionary_source: 'builtin',
        issues,
      },
    };
  },

  async spellSuggest(word: string, lang?: string | null) {
    if (isTauriRuntime()) {
      return commands.spellSuggest(word, lang ?? null);
    }
    return { status: 'ok' as const, data: word ? [`${word}`] : [] };
  },

  async spellLearn(word: string) {
    if (isTauriRuntime()) {
      return commands.spellLearn(word);
    }
    browserPersonalWords.add(word.trim().toLowerCase());
    return { status: 'ok' as const, data: Array.from(browserPersonalWords).sort() };
  },

  async spellListLanguages() {
    if (isTauriRuntime()) {
      return commands.spellListLanguages();
    }
    return {
      status: 'ok' as const,
      data: [
        { code: 'da', label: 'Dansk', source: 'bundled' },
        { code: 'en', label: 'English', source: 'builtin' },
        { code: 'es', label: 'Español', source: 'builtin' },
        { code: 'hu', label: 'Magyar', source: 'bundled' },
        { code: 'uk', label: 'Українська', source: 'bundled' },
      ],
    };
  },

  async backupCreateNow() {
    if (isTauriRuntime()) {
      return commands.backupCreateNow();
    }
    const today = new Date().toISOString().slice(0, 10);
    const fileName = `clio-backup-${today}-120000.zip`;
    const fullPath = `${browserRootPath}/.clio/backups/${fileName}`;
    browserBackups = [
      { file_name: fileName, full_path: fullPath, size_bytes: 2048, created_date: today },
      ...browserBackups,
    ].slice(0, 14);
    return {
      status: 'ok' as const,
      data: {
        archive_path: fullPath,
        file_name: fileName,
        files_included: browserSheets.length,
        missed_files: [],
        pruned_count: 0,
      },
    };
  },

  async backupRunDaily() {
    if (isTauriRuntime()) {
      return commands.backupRunDaily();
    }
    const today = new Date().toISOString().slice(0, 10);
    if (browserBackups.some((b) => b.created_date === today)) {
      return { status: 'ok' as const, data: null };
    }
    return this.backupCreateNow();
  },

  async backupList() {
    if (isTauriRuntime()) {
      return commands.backupList();
    }
    return { status: 'ok' as const, data: [...browserBackups] };
  },

  async pickManuscriptFiles() {
    if (isTauriRuntime()) {
      const selected = await openDialog({
        directory: false,
        multiple: true,
        filters: [{ name: 'Manuscripts', extensions: ['docx', 'txt', 'md', 'markdown'] }],
      });
      if (Array.isArray(selected)) return selected;
      if (typeof selected === 'string') return [selected];
      return null;
    }
    return ['/Demo/Import/Chapter.docx'];
  },

  async importNeoLibrary(sourceNeoDir: string, targetClioDir: string) {
    if (isTauriRuntime()) {
      return commands.importNeoLibrary(sourceNeoDir, targetClioDir);
    }
    for (const listener of browserImportProgressListeners) {
      listener({ stage: 'done', percent: 100, detail: 'NEO library migration complete' });
    }
    return {
      status: 'ok' as const,
      data: {
        target_path: targetClioDir,
        created_sheets: ['Imported Book/01-Chapter.md'],
        books_imported: 1,
        darlings_imported: 0,
        warnings: [],
      },
    };
  },

  async importManuscriptFiles(sourcePaths: string[], targetFolderRelPath: string) {
    if (isTauriRuntime()) {
      return commands.importManuscriptFiles(sourcePaths, targetFolderRelPath);
    }
    for (const listener of browserImportProgressListeners) {
      listener({ stage: 'done', percent: 100, detail: 'Import complete' });
    }
    return {
      status: 'ok' as const,
      data: {
        target_path: targetFolderRelPath || browserRootPath,
        created_sheets: sourcePaths.map((p) => p.split(/[\\/]/).pop() ?? 'imported.md'),
        books_imported: 0,
        darlings_imported: 0,
        warnings: [],
      },
    };
  },

  async onImportProgress(handler: (event: ImportProgressEvent) => void) {
    if (isTauriRuntime()) {
      const unlisten = await events.importProgressEvent.listen((ev) => {
        handler(ev.payload);
      });
      return unlisten;
    }
    browserImportProgressListeners.add(handler);
    return () => {
      browserImportProgressListeners.delete(handler);
    };
  },

  async onWorkspaceDelta(handler: (event: WorkspaceDeltaEvent) => void) {
    if (isTauriRuntime()) {
      const unlisten = await events.workspaceDeltaEvent.listen((ev) => {
        handler(ev.payload);
      });
      return unlisten;
    }
    browserDeltaListeners.add(handler);
    return () => {
      browserDeltaListeners.delete(handler);
    };
  },

  async onConflictResolved(handler: (event: ConflictResolvedEvent) => void) {
    if (isTauriRuntime()) {
      const unlisten = await events.conflictResolvedEvent.listen((ev) => {
        handler(ev.payload);
      });
      return unlisten;
    }
    browserConflictListeners.add(handler);
    return () => {
      browserConflictListeners.delete(handler);
    };
  },

  async onCloseRequested(handler: () => void) {
    if (isTauriRuntime()) {
      const unlisten = await getCurrentWindow().onCloseRequested((event) => {
        event.preventDefault();
        handler();
      });
      return unlisten;
    }
    return () => {};
  },

  async minimizeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().minimize();
    }
  },

  async toggleMaximizeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().toggleMaximize();
    }
  },

  async closeWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().close();
    }
  },

  async destroyWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().destroy();
    }
  },

  async startDraggingWindow() {
    if (isTauriRuntime()) {
      await getCurrentWindow().startDragging();
    }
  },
};
