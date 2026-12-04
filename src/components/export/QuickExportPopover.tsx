import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Download,
  FileCode,
  FileText,
  FileType,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import { memo, type ReactNode, useState } from 'react';
import type {
  ExportFormat,
  ExportStyleId,
  HtmlMode,
  PageOrientation,
  PaperSize,
} from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { resolveExportScopePaths, useExportStore } from '../../store/exportStore';

interface FormatTabDef {
  id: ExportFormat;
  labelKey: string;
  translate?: boolean;
  icon: ReactNode;
  matches: (fmt: ExportFormat) => boolean;
}

const FORMAT_TABS: FormatTabDef[] = [
  {
    id: 'pdf',
    labelKey: 'PDF',
    icon: <FileText className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'pdf',
  },
  {
    id: 'epub',
    labelKey: 'EPUB',
    icon: <BookOpen className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'epub',
  },
  {
    id: 'docx',
    labelKey: 'DOCX',
    icon: <FileType className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'docx',
  },
  {
    id: 'html',
    labelKey: 'HTML',
    icon: <Code2 className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'html',
  },
  {
    id: 'rtf',
    labelKey: 'RTF',
    icon: <FileText className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'rtf',
  },
  {
    id: 'markdown',
    labelKey: 'Clean Markdown',
    translate: true,
    icon: <FileCode className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'markdown' || f === 'text_bundle' || f === 'text_pack',
  },
  {
    id: 'plain_text',
    labelKey: 'Text',
    translate: true,
    icon: <FileText className="w-3.5 h-3.5 stroke-[1.75]" />,
    matches: (f) => f === 'plain_text',
  },
];

const PRINT_STYLES: Array<{ id: ExportStyleId; label: string }> = [
  { id: 'academic_apa_7', label: 'Academic APA 7' },
  { id: 'academic_mla', label: 'Academic MLA' },
  { id: 'academic_chicago', label: 'Academic Chicago' },
  { id: 'novel_print_6x_9', label: 'Novel Print (6×9)' },
  { id: 'manuscript_shunn', label: 'Manuscript (William Shunn)' },
  { id: 'minimalist_essay', label: 'Minimalist Essay' },
];

const EPUB_STYLES: Array<{ id: ExportStyleId; label: string }> = [
  { id: 'epub_classic', label: 'EPUB Classic' },
  { id: 'epub_swiss', label: 'EPUB Swiss' },
  { id: 'epub_modern', label: 'EPUB Modern' },
];

const PAPER_SIZES: Array<{ id: PaperSize; label: string }> = [
  { id: 'a4', label: 'A4 (210 × 297 mm)' },
  { id: 'letter', label: 'US Letter (8.5 × 11 in)' },
  { id: 'legal', label: 'US Legal (8.5 × 14 in)' },
  { id: 'executive', label: 'Executive (7.25 × 10.5 in)' },
  { id: 'kdp_5x_8', label: 'KDP 5 × 8 in' },
  { id: 'kdp_52_5x_8', label: 'KDP 5.25 × 8 in' },
  { id: 'kdp_5_5x_85', label: 'KDP 5.5 × 8.5 in' },
  { id: 'kdp_6x_9', label: 'KDP 6 × 9 in' },
];

export const QuickExportPopover = memo(function QuickExportPopover() {
  const locale = useAppStore((s) => s.locale);
  const open = useExportStore((s) => s.open);
  const scopeMode = useExportStore((s) => s.scopeMode);
  const format = useExportStore((s) => s.format);
  const styleId = useExportStore((s) => s.styleId);
  const paperSize = useExportStore((s) => s.paperSize);
  const orientation = useExportStore((s) => s.orientation);
  const htmlMode = useExportStore((s) => s.htmlMode);
  const clean = useExportStore((s) => s.clean);
  const metadata = useExportStore((s) => s.metadata);
  const preview = useExportStore((s) => s.preview);
  const loadingPreview = useExportStore((s) => s.loadingPreview);
  const exporting = useExportStore((s) => s.exporting);
  const progress = useExportStore((s) => s.progress);
  const lastSavedPath = useExportStore((s) => s.lastSavedPath);
  const error = useExportStore((s) => s.error);

  const closeExport = useExportStore((s) => s.closeExport);
  const setScopeMode = useExportStore((s) => s.setScopeMode);
  const setFormat = useExportStore((s) => s.setFormat);
  const setStyleId = useExportStore((s) => s.setStyleId);
  const setPaperSize = useExportStore((s) => s.setPaperSize);
  const setOrientation = useExportStore((s) => s.setOrientation);
  const setHtmlMode = useExportStore((s) => s.setHtmlMode);
  const patchClean = useExportStore((s) => s.patchClean);
  const patchMetadata = useExportStore((s) => s.patchMetadata);
  const saveExportToFile = useExportStore((s) => s.saveExportToFile);
  const copyExportToClipboard = useExportStore((s) => s.copyExportToClipboard);

  const [metaExpanded, setMetaExpanded] = useState(false);

  void locale;

  if (!open) return null;

  const groupScope = resolveExportScopePaths('group');
  const activeScope = resolveExportScopePaths(scopeMode);
  const isMarkdownFamily =
    format === 'markdown' || format === 'text_bundle' || format === 'text_pack';
  const showStyles = format === 'pdf' || format === 'epub' || format === 'docx' || format === 'html';
  const showPaper = format === 'pdf' || format === 'docx';
  const availableStyles = format === 'epub' ? EPUB_STYLES : PRINT_STYLES;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeExport();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="quick-export-popover"
          aria-describedby={undefined}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[min(960px,92vw)] h-[min(680px,84vh)] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border shadow-2xl flex flex-col overflow-hidden outline-none"
        >
          {/* Header */}
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between px-4 py-3 border-b shrink-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)] truncate">
                {t('Quick Export')}
              </Dialog.Title>
              <div
                role="group"
                aria-label={t('Export scope')}
                className="inline-flex items-center rounded-[6px] p-0.5 bg-[var(--bg-hover)] border border-[var(--border-hairline)]"
              >
                <button
                  type="button"
                  data-testid="export-scope-sheet"
                  onClick={() => setScopeMode('sheet')}
                  className={`px-2.5 py-1 rounded-[4px] text-[11px] font-medium transition-colors ${
                    scopeMode === 'sheet'
                      ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {t('Current Sheet')}
                </button>
                <button
                  type="button"
                  data-testid="export-scope-group"
                  onClick={() => setScopeMode('group')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-medium transition-colors ${
                    scopeMode === 'group'
                      ? 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Layers className="w-3 h-3 stroke-[1.75]" />
                  <span>{t('Group')}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    ({groupScope.relPaths.length})
                  </span>
                </button>
              </div>
              <span className="text-[11px] text-[var(--ink-muted)] truncate">
                {activeScope.label}
              </span>
            </div>

            <button
              type="button"
              data-testid="export-close-btn"
              aria-label={t('Close')}
              onClick={closeExport}
              className="p-1.5 rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>

          {/* Format selector tabs */}
          <div
            role="tablist"
            aria-label={t('Export format')}
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center gap-1 px-4 py-2 border-b bg-[var(--bg-sidebar)] shrink-0 overflow-x-auto"
          >
            {FORMAT_TABS.map((tab) => {
              const active = tab.matches(format);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`export-format-${tab.id}`}
                  onClick={() => setFormat(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium transition-colors shrink-0 ${
                    active
                      ? 'bg-[var(--clio-accent)] text-white'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.translate ? t(tab.labelKey) : tab.labelKey}</span>
                </button>
              );
            })}
          </div>

          {/* Body: Left Options + Right Live Preview */}
          <div className="flex flex-1 min-h-0 overflow-hidden">
            {/* Options Column */}
            <aside
              style={{ borderColor: 'var(--border-hairline)' }}
              className="w-[310px] shrink-0 border-r overflow-y-auto p-4 space-y-4 bg-[var(--bg-sidebar)]"
            >
              {/* Markdown sub-variants */}
              {isMarkdownFamily && (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Package Format')}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'markdown', label: '.md' },
                        { id: 'text_bundle', label: '.textbundle' },
                        { id: 'text_pack', label: '.textpack' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`export-format-${opt.id}`}
                        onClick={() => setFormat(opt.id)}
                        className={`px-2 py-1.5 rounded-[6px] text-[11px] font-mono border transition-colors ${
                          format === opt.id
                            ? 'border-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--clio-accent)] font-semibold'
                            : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p
                    data-testid="export-markdown-purpose-note"
                    className="text-[11px] text-[var(--ink-muted)] leading-relaxed pt-1"
                  >
                    {t(
                      'Combines your selected sheets into a single clean Markdown file, stripping YAML frontmatter and private %%comments%%.',
                    )}
                  </p>
                </div>
              )}

              {/* Editorial Stylesheet */}
              {showStyles && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="export-style-select"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    {t('Editorial Style')}
                  </label>
                  <select
                    id="export-style-select"
                    data-testid="export-style-select"
                    value={styleId}
                    onChange={(e) => setStyleId(e.target.value as ExportStyleId)}
                    className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                  >
                    {availableStyles.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Paper size & orientation */}
              {showPaper && (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="export-paper-select"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
                    >
                      {t('Paper Size')}
                    </label>
                    <select
                      id="export-paper-select"
                      data-testid="export-paper-select"
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                      className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                    >
                      {PAPER_SIZES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {t('Orientation')}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['portrait', 'landscape'] as PageOrientation[]).map((ori) => (
                        <button
                          key={ori}
                          type="button"
                          data-testid={`export-orientation-${ori}`}
                          onClick={() => setOrientation(ori)}
                          className={`px-2.5 py-1.5 rounded-[6px] text-[12px] border transition-colors ${
                            orientation === ori
                              ? 'border-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--clio-accent)] font-medium'
                              : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {ori === 'portrait' ? t('Portrait') : t('Landscape')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* HTML Mode */}
              {format === 'html' && (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('HTML Output')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'full_document', label: t('Full Document') },
                        { id: 'fragment', label: t('Fragment') },
                      ] as Array<{ id: HtmlMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`export-html-mode-${m.id}`}
                        onClick={() => setHtmlMode(m.id)}
                        className={`px-2.5 py-1.5 rounded-[6px] text-[12px] border transition-colors ${
                          htmlMode === m.id
                            ? 'border-[var(--clio-accent)] bg-[var(--bg-active)] text-[var(--clio-accent)] font-medium'
                            : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Cleanup & Assembly */}
              <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t('Manuscript Cleanup')}
                </span>

                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clean.strip_comments ?? true}
                    onChange={(e) => patchClean({ strip_comments: e.target.checked })}
                    className="rounded border-[var(--border-hairline)] accent-[var(--clio-accent)]"
                  />
                  <span>{t('Strip %%comments%%')}</span>
                </label>

                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clean.strip_inline_notes ?? true}
                    onChange={(e) => patchClean({ strip_inline_notes: e.target.checked })}
                    className="rounded border-[var(--border-hairline)] accent-[var(--clio-accent)]"
                  />
                  <span>{t('Strip {++inline notes++}')}</span>
                </label>

                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clean.chapter_breaks ?? true}
                    onChange={(e) => patchClean({ chapter_breaks: e.target.checked })}
                    className="rounded border-[var(--border-hairline)] accent-[var(--clio-accent)]"
                  />
                  <span>{t('Separate joined sheets')}</span>
                </label>

                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clean.include_sheet_titles ?? false}
                    onChange={(e) => patchClean({ include_sheet_titles: e.target.checked })}
                    className="rounded border-[var(--border-hairline)] accent-[var(--clio-accent)]"
                  />
                  <span>{t('Include sheet titles')}</span>
                </label>

                {format === 'plain_text' && (
                  <label className="flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clean.plain_text_keep_markdown ?? false}
                      onChange={(e) =>
                        patchClean({ plain_text_keep_markdown: e.target.checked })
                      }
                      className="rounded border-[var(--border-hairline)] accent-[var(--clio-accent)]"
                    />
                    <span>{t('Keep Markdown syntax')}</span>
                  </label>
                )}
              </div>

              {/* Optional Metadata */}
              <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setMetaExpanded((v) => !v)}
                  className="flex items-center justify-between w-full text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <span>{t('Book & Citation Metadata')}</span>
                  <span>{metaExpanded ? '−' : '+'}</span>
                </button>
                {metaExpanded && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      placeholder={t('Title (optional)')}
                      value={metadata.title ?? ''}
                      onChange={(e) => patchMetadata({ title: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                    />
                    <input
                      type="text"
                      placeholder={t('Author (optional)')}
                      value={metadata.author ?? ''}
                      onChange={(e) => patchMetadata({ author: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                    />
                    <input
                      type="text"
                      placeholder={t('Publisher / Language (optional)')}
                      value={metadata.publisher ?? ''}
                      onChange={(e) => patchMetadata({ publisher: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                    />
                    <input
                      type="text"
                      placeholder={t('Bibliography .bib path (optional)')}
                      value={metadata.bibliography_rel_path ?? ''}
                      onChange={(e) =>
                        patchMetadata({ bibliography_rel_path: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[6px] text-[12px] font-mono bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] outline-none focus:border-[var(--clio-accent)]"
                    />
                  </div>
                )}
              </div>
            </aside>

            {/* Right Column: Instant Live Preview */}
            <section className="flex-1 flex flex-col min-w-0 bg-[var(--bg-canvas)]">
              {/* Preview metrics bar */}
              <div
                style={{ borderColor: 'var(--border-hairline)' }}
                className="flex items-center justify-between px-4 py-2 border-b text-[11px] text-[var(--ink-secondary)] shrink-0"
              >
                <div className="flex items-center gap-3">
                  <span data-testid="export-preview-words" className="font-mono">
                    {preview ? `${preview.word_count.toLocaleString()} ${t('words')}` : '—'}
                  </span>
                  <span className="text-[var(--ink-muted)]">·</span>
                  <span data-testid="export-preview-pages" className="font-mono">
                    {preview
                      ? `~${preview.estimated_pages} ${
                          preview.estimated_pages === 1 ? t('page') : t('pages')
                        }`
                      : '—'}
                  </span>
                </div>
                {loadingPreview && (
                  <span className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{t('Updating preview…')}</span>
                  </span>
                )}
              </div>

              {/* Non-blocking warnings */}
              {preview && preview.warnings.length > 0 && (
                <div
                  data-testid="export-preview-warnings"
                  className="px-4 py-2 border-b border-amber-500/25 bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2 shrink-0"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    {preview.warnings.map((w, idx) => (
                      <div key={idx}>{w}</div>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview surface */}
              <div className="flex-1 min-h-0 p-4 overflow-hidden flex flex-col">
                {error ? (
                  <div
                    data-testid="export-error-banner"
                    className="m-auto max-w-md text-center space-y-2 text-[12px] text-[var(--ink-secondary)]"
                  >
                    <AlertTriangle className="w-5 h-5 mx-auto text-amber-500" />
                    <p>{error}</p>
                  </div>
                ) : preview ? (
                  <iframe
                    title={t('Export Preview')}
                    data-testid="export-preview-frame"
                    sandbox=""
                    srcDoc={preview.preview_html}
                    className="w-full h-full rounded-[6px] border border-[var(--border-hairline)] bg-white shadow-sm"
                  />
                ) : (
                  <div className="m-auto text-[12px] text-[var(--ink-muted)]">
                    {t('Generating preview…')}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Footer: Status + Copy / Save actions (NO automatic external app opener) */}
          <div
            style={{ borderColor: 'var(--border-hairline)' }}
            className="flex items-center justify-between gap-4 px-4 py-3 border-t bg-[var(--bg-sidebar)] shrink-0"
          >
            <div className="flex-1 min-w-0 text-[11px]">
              {exporting && progress ? (
                <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--clio-accent)] shrink-0" />
                  <span className="truncate">
                    {progress.detail} ({progress.percent}%)
                  </span>
                </div>
              ) : lastSavedPath ? (
                <div
                  data-testid="export-saved-path"
                  className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 truncate"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate" title={lastSavedPath}>
                    {t('Saved to')}: {lastSavedPath}
                  </span>
                </div>
              ) : (
                <span className="text-[var(--ink-muted)]">
                  {t('Exports locally with atomic write — no external cloud required.')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="export-copy-btn"
                disabled={!preview || exporting}
                onClick={() => void copyExportToClipboard()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 transition-colors"
              >
                <ClipboardCopy className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{t('Copy')}</span>
              </button>

              <button
                type="button"
                data-testid="export-save-btn"
                disabled={exporting || activeScope.relPaths.length === 0}
                onClick={() => void saveExportToFile()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium bg-[var(--clio-accent)] text-white hover:brightness-105 disabled:opacity-50 transition-all"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 stroke-[1.75]" />
                )}
                <span>{t('Save File…')}</span>
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});
