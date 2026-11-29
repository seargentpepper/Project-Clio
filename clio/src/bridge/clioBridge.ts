import { getCurrentWindow } from '@tauri-apps/api/window';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  commands,
  events,
  type AppError,
  type BatchSheetItem,
  type BootstrapPayload,
  type ConflictResolvedEvent,
  type CreateSheetResult,
  type EditorSettings,
  type FocusMode,
  type FolderNode,
  type GoalFilterState,
  type KeywordMatchMode,
  type LanguageOption,
  type MoveItemResult,
  type PageWidth,
  type PanelLayoutState,
  type PlatformKind,
  type RenameItemResult,
  type Result as IpcResult,
  type SavedFiltersPayload,
  type SavedSmartFilter,
  type SettingsPatch,
  type SheetDocument,
  type SheetMetadata,
  type SheetPreview,
  type SheetSaveOutcome,
  type SheetSaveResult,
  type SheetSummary,
  type SmartFilterQuery,
  type SortRuleKind,
  type SplitSheetResult,
  type ThemeMode,
  type UserSettings,
  type WorkspaceDeltaEvent,
  type WorkspaceSnapshot,
  type WorkspaceSortRules,
} from '../ipc/bindings';

export type {
  AppError,
  BatchSheetItem,
  BootstrapPayload,
  ConflictResolvedEvent,
  CreateSheetResult,
  EditorSettings,
  FocusMode,
  FolderNode,
  GoalFilterState,
  IpcResult,
  KeywordMatchMode,
  LanguageOption,
  MoveItemResult,
  PageWidth,
  PanelLayoutState,
  PlatformKind,
  RenameItemResult,
  SavedFiltersPayload,
  SavedSmartFilter,
  SettingsPatch,
  SheetDocument,
  SheetMetadata,
  SheetPreview,
  SheetSaveOutcome,
  SheetSaveResult,
  SheetSummary,
  SmartFilterQuery,
  SortRuleKind,
  SplitSheetResult,
  ThemeMode,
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
const browserOrderByFolder = new Map<string, string[]>();
let browserSavedFilters: SavedSmartFilter[] = [];
let browserSortRules: Record<string, SortRuleKind> = {};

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

export interface ClioBridge {
  bootstrap(): Promise<IpcResult<BootstrapPayload, AppError>>;
  updateSettings(patch: SettingsPatch): Promise<IpcResult<UserSettings, AppError>>;
  pickWorkspaceFolder(): Promise<string | null>;
  openWorkspace(rootPath: string): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  readSheetPreview(relPath: string): Promise<IpcResult<SheetPreview, AppError>>;
  readSheet(relPath: string): Promise<IpcResult<SheetDocument, AppError>>;
  saveSheet(
    relPath: string,
    bodyMarkdown: string,
    expectedHash: string,
  ): Promise<IpcResult<SheetSaveResult, AppError>>;
  createFolder(parentRelPath: string, name: string): Promise<IpcResult<WorkspaceSnapshot, AppError>>;
  createSheet(parentRelPath: string, name: string): Promise<IpcResult<CreateSheetResult, AppError>>;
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
    browserSettingsCache = {
      ...browserSettingsCache,
      theme: patch.theme ?? browserSettingsCache.theme,
      ui_language: patch.ui_language ?? browserSettingsCache.ui_language,
      layout: patch.layout ?? browserSettingsCache.layout,
      last_workspace_path:
        patch.last_workspace_path !== undefined && patch.last_workspace_path !== null
          ? patch.last_workspace_path
          : browserSettingsCache.last_workspace_path,
      editor: patch.editor ?? browserSettingsCache.editor,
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
    browserSettingsCache = {
      ...browserSettingsCache,
      last_workspace_path: rootPath,
    };
    return { status: 'ok', data: buildBrowserSnapshot(rootPath) };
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
        disk_hash: computeBrowserHash(found.body_markdown),
        read_only: found.frontmatter_malformed,
      },
    };
  },

  async saveSheet(relPath: string, bodyMarkdown: string, expectedHash: string) {
    if (isTauriRuntime()) {
      return commands.sheetSave(relPath, bodyMarkdown, expectedHash);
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
    const summary = summarizeBrowserSheet(browserSheets[idx]);
    return {
      status: 'ok',
      data: {
        outcome,
        new_hash: computeBrowserHash(bodyMarkdown),
        summary,
        snapshot: buildBrowserSnapshot(browserRootPath),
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
