import {
  AlertTriangle,
  Camera,
  Flame,
  History,
  MessageSquare,
  Plus,
  StickyNote,
  Tag,
  Target,
  X,
} from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import { extractInlineAnnotations, jumpToEditorOffset } from '../../editor/editorActions';
import { formatNumber, t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';
import { type InspectorTab, useInspectorStore } from '../../store/inspectorStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { SnapshotDiffModal } from './SnapshotDiffModal';

const STATUS_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'idea', label: 'Idea' },
  { value: 'draft', label: 'Draft' },
  { value: 'revision', label: 'Revision' },
  { value: 'final', label: 'Final' },
];

export function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+[.!?]+/g);
  if (matches) return matches.length;
  return text.trim().length > 0 ? 1 : 0;
}

export function estimateReadingMinutes(words: number): number {
  if (words <= 0) return 0;
  return Math.max(1, Math.ceil(words / 200));
}

export const InspectorDrawer = memo(function InspectorDrawer() {
  const locale = useAppStore((s) => s.locale);
  const snapshot = useWorkspaceStore((s) => s.snapshot);
  const selectedFolderRelPath = useWorkspaceStore((s) => s.selectedFolderRelPath);
  const selectedSheetRelPath = useWorkspaceStore((s) => s.selectedSheetRelPath);
  const activePreview = useWorkspaceStore((s) => s.activePreview);

  const bodyMarkdown = useEditorStore((s) => s.bodyMarkdown);
  const editorRelPath = useEditorStore((s) => s.relPath);
  const editorIsDirty = useEditorStore((s) => s.isDirty);
  const liveWordCount = useEditorStore((s) => s.liveWordCount);

  const activeTab = useInspectorStore((s) => s.activeTab);
  const dailyCounts = useInspectorStore((s) => s.dailyCounts);
  const notesByPath = useInspectorStore((s) => s.notesByPath);
  const snapshotsByPath = useInspectorStore((s) => s.snapshotsByPath);
  const activeDiff = useInspectorStore((s) => s.activeDiff);
  const activeDiffRelPath = useInspectorStore((s) => s.activeDiffRelPath);

  const setActiveTab = useInspectorStore((s) => s.setActiveTab);
  const loadDailyCounts = useInspectorStore((s) => s.loadDailyCounts);
  const updateSheetMeta = useInspectorStore((s) => s.updateSheetMeta);
  const loadSheetNotes = useInspectorStore((s) => s.loadSheetNotes);
  const saveSheetNotes = useInspectorStore((s) => s.saveSheetNotes);
  const loadSnapshots = useInspectorStore((s) => s.loadSnapshots);
  const takeManualSnapshot = useInspectorStore((s) => s.takeManualSnapshot);
  const openSnapshotDiff = useInspectorStore((s) => s.openSnapshotDiff);
  const closeSnapshotDiff = useInspectorStore((s) => s.closeSnapshotDiff);
  const restoreSnapshot = useInspectorStore((s) => s.restoreSnapshot);

  const [newKeyword, setNewKeyword] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [snapLabel, setSnapLabel] = useState('');

  void locale;

  const summary =
    snapshot?.sheets.find((s) => s.rel_path === selectedSheetRelPath) ??
    activePreview?.summary ??
    null;

  const activeRelPath = summary?.rel_path ?? null;
  const activeBody = editorRelPath === activeRelPath ? bodyMarkdown : (activePreview?.body_markdown ?? '');

  // Load daily counts when goals tab is open and workspace is loaded
  useEffect(() => {
    if (snapshot && activeTab === 'goals') {
      void loadDailyCounts();
    }
  }, [snapshot, activeTab, loadDailyCounts]);

  // Load notes on demand when notes tab is active
  useEffect(() => {
    if (activeRelPath && activeTab === 'notes') {
      void loadSheetNotes(activeRelPath);
    }
  }, [activeRelPath, activeTab, loadSheetNotes]);

  useEffect(() => {
    if (activeRelPath) {
      setNotesDraft(notesByPath[activeRelPath] ?? '');
    } else {
      setNotesDraft('');
    }
  }, [activeRelPath, notesByPath]);

  // Load snapshots strictly on demand when snapshots tab is active
  useEffect(() => {
    if (activeRelPath && activeTab === 'snapshots') {
      void loadSnapshots(activeRelPath);
    }
  }, [activeRelPath, activeTab, loadSnapshots]);

  const wordCount =
    editorIsDirty && editorRelPath && editorRelPath === activeRelPath
      ? liveWordCount
      : (summary?.word_count ?? liveWordCount);
  const charCount = summary?.char_count ?? activeBody.length;
  const sentenceCount = useMemo(() => countSentences(activeBody), [activeBody]);
  const readingMinutes = estimateReadingMinutes(wordCount);
  const goal = summary?.metadata.goal ?? 1200;
  const ratio = goal > 0 ? Math.min(1, wordCount / goal) : 0;
  const remainingWords = goal - wordCount;

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference * (1 - ratio);

  // Cascade folder aggregation (active folder + all nested subfolders)
  const folderCascade = useMemo(() => {
    if (!snapshot) return { words: 0, goal: 0, count: 0 };
    const prefix = selectedFolderRelPath ?? '';
    const matched = snapshot.sheets.filter((s) =>
      prefix === ''
        ? true
        : s.folder_rel_path === prefix || s.folder_rel_path.startsWith(`${prefix}/`),
    );
    return {
      words: matched.reduce((acc, s) => acc + s.word_count, 0),
      goal: matched.reduce((acc, s) => acc + (s.metadata.goal ?? 0), 0),
      count: matched.length,
    };
  }, [snapshot, selectedFolderRelPath]);

  const keywords = summary?.metadata.keywords ?? [];
  const status = summary?.metadata.status ?? '';
  const synopsis = summary?.metadata.synopsis ?? '';
  const bibliography = summary?.metadata.bibliography ?? '';
  const isMalformed = Boolean(summary?.frontmatter_malformed);

  const annotations = useMemo(() => extractInlineAnnotations(activeBody), [activeBody]);
  const snapshots = activeRelPath ? (snapshotsByPath[activeRelPath] ?? []) : [];

  const tabs: Array<{ id: InspectorTab; label: string; icon: typeof Target }> = [
    { id: 'goals', label: t('Goals'), icon: Target },
    { id: 'properties', label: t('Properties'), icon: Tag },
    { id: 'notes', label: t('Notes'), icon: StickyNote },
    { id: 'snapshots', label: t('Saved Versions'), icon: History },
  ];

  const handleAddKeyword = async () => {
    if (!activeRelPath || isMalformed) return;
    const clean = newKeyword.trim();
    if (!clean) return;
    if (!keywords.includes(clean)) {
      await updateSheetMeta(activeRelPath, {
        keywords: [...keywords, clean],
      });
    }
    setNewKeyword('');
  };

  const handleRemoveKeyword = async (kw: string) => {
    if (!activeRelPath || isMalformed) return;
    await updateSheetMeta(activeRelPath, {
      keywords: keywords.filter((k) => k !== kw),
    });
  };

  return (
    <aside
      data-testid="inspector-drawer"
      aria-label={t('Inspector')}
      style={{
        width: '280px',
        backgroundColor: 'var(--bg-inspector)',
        borderColor: 'var(--border-hairline)',
      }}
      className="border-l flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* 4-tab switcher */}
      <div
        role="tablist"
        aria-label={t('Inspector sections')}
        style={{ borderColor: 'var(--border-subtle)' }}
        className="h-9 border-b px-1.5 flex items-center justify-between gap-1 shrink-0"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`inspector-tab-${tab.id}`}
              title={tab.label}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1 py-1 px-1.5 rounded-[5px] text-[11px] font-medium transition-colors ${
                selected
                  ? 'bg-[var(--bg-active)] text-[var(--clio-accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 stroke-[1.75] shrink-0" />
              <span className="truncate hidden xl:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* TAB 1: GOALS & STATS */}
        {activeTab === 'goals' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t('Goal Progress')}
              </h2>
              <Target className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
            </div>

            <div className="flex items-center gap-4 px-1">
              <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="var(--clio-accent)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={progressOffset}
                />
              </svg>
              <div className="space-y-1">
                <div className="clio-counter tabular-nums text-[18px] font-semibold leading-none text-[var(--ink-primary)]">
                  {formatNumber(wordCount)} / {formatNumber(goal)}
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  {remainingWords >= 0
                    ? `${formatNumber(remainingWords)} ${t('left')}`
                    : `+${formatNumber(Math.abs(remainingWords))} ${t('over goal')}`}
                </div>
              </div>
            </div>

            <div
              style={{ borderColor: 'var(--border-hairline)' }}
              className="border-t pt-3 space-y-2 text-[12px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t('Words')}</span>
                <span className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]">
                  {formatNumber(wordCount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t('Characters')}</span>
                <span className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]">
                  {formatNumber(charCount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t('Sentences')}</span>
                <span
                  data-testid="inspector-sentence-count"
                  className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]"
                >
                  {formatNumber(sentenceCount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t('Reading time')}</span>
                <span
                  data-testid="inspector-reading-time"
                  className="clio-counter tabular-nums font-medium text-[var(--ink-primary)]"
                >
                  {readingMinutes} min
                </span>
              </div>
              {status && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-secondary)]">{t('Status')}</span>
                  <span className="font-medium text-[var(--ink-primary)]">{status}</span>
                </div>
              )}
            </div>

            {/* Folder cascade totals */}
            {snapshot && (
              <div
                data-testid="inspector-folder-cascade"
                style={{ borderColor: 'var(--border-hairline)' }}
                className="border-t pt-3 space-y-1.5 text-[12px]"
              >
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {selectedFolderRelPath || snapshot.root_name}
                </h3>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-secondary)]">{t('Group words')}</span>
                  <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                    {formatNumber(folderCascade.words)}
                  </span>
                </div>
                {folderCascade.goal > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ink-secondary)]">{t('Group goal')}</span>
                    <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                      {formatNumber(folderCascade.goal)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Daily writing counts & streak */}
            <div
              data-testid="inspector-daily-counts"
              style={{ borderColor: 'var(--border-hairline)' }}
              className="border-t pt-3 space-y-1.5 text-[12px]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t('Daily Progress')}
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--clio-accent)] tabular-nums">
                  <Flame className="w-3 h-3 stroke-[1.75]" />
                  {dailyCounts.streak_days}d
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t('Today net words')}</span>
                <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                  {dailyCounts.today_words >= 0 ? '+' : ''}
                  {formatNumber(dailyCounts.today_words)}
                </span>
              </div>
            </div>

            {keywords.length > 0 && (
              <div
                style={{ borderColor: 'var(--border-hairline)' }}
                className="border-t pt-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Keywords')}
                  </h3>
                  <Tag className="w-3.5 h-3.5 stroke-[1.75] text-[var(--ink-muted)]" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {keywords.map((kw) => (
                    <span
                      key={kw}
                      style={{
                        backgroundColor: 'var(--bg-hover)',
                        color: 'var(--ink-secondary)',
                      }}
                      className="px-2 py-0.5 rounded-[4px] text-[11px] font-medium"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: YAML PROPERTIES */}
        {activeTab === 'properties' && (
          <div data-testid="inspector-properties-panel" className="space-y-4 text-[12px]">
            {!activeRelPath ? (
              <p className="text-[var(--ink-muted)]">{t('Select a sheet to edit properties')}</p>
            ) : (
              <>
                {isMalformed && (
                  <div
                    data-testid="inspector-yaml-readonly-banner"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="flex items-center gap-2 rounded-[6px] border px-2.5 py-2 text-[11px] text-[var(--ink-secondary)]"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{t('Read-only until YAML is repaired')}</span>
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Status')}
                  </span>
                  <select
                    data-testid="inspector-status-select"
                    disabled={isMalformed}
                    value={status}
                    onChange={(e) => {
                      const val = e.target.value;
                      void updateSheetMeta(activeRelPath, {
                        status: val || null,
                        clear_status: val === '',
                      });
                    }}
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(opt.label)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Word Goal')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    disabled={isMalformed}
                    data-testid="inspector-goal-input"
                    defaultValue={summary?.metadata.goal ?? ''}
                    key={`goal-${activeRelPath}-${summary?.metadata.goal ?? ''}`}
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) {
                        void updateSheetMeta(activeRelPath, { clear_goal: true });
                        return;
                      }
                      const num = Number.parseInt(raw, 10);
                      if (Number.isFinite(num) && num > 0) {
                        void updateSheetMeta(activeRelPath, { goal: num });
                      }
                    }}
                    placeholder="1200"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2 py-1.5 text-[var(--ink-primary)] outline-none tabular-nums"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Keywords')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {keywords.map((kw) => (
                      <span
                        key={kw}
                        style={{ backgroundColor: 'var(--bg-hover)' }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11px] text-[var(--ink-primary)]"
                      >
                        <span>{kw}</span>
                        {!isMalformed && (
                          <button
                            type="button"
                            aria-label={`Remove ${kw}`}
                            onClick={() => void handleRemoveKeyword(kw)}
                            className="text-[var(--ink-muted)] hover:text-[#D9383A]"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAddKeyword();
                    }}
                    className="flex gap-1"
                  >
                    <input
                      type="text"
                      disabled={isMalformed}
                      data-testid="inspector-keyword-input"
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder={t('Add keyword…')}
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      className="flex-1 min-w-0 rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isMalformed}
                      data-testid="inspector-keyword-add-btn"
                      style={{ borderColor: 'var(--border-hairline)' }}
                      className="px-2 rounded-[6px] border text-[var(--ink-secondary)] hover:text-[var(--clio-accent)]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Synopsis')}
                  </span>
                  <textarea
                    rows={4}
                    disabled={isMalformed}
                    data-testid="inspector-synopsis-input"
                    defaultValue={synopsis}
                    key={`syn-${activeRelPath}-${synopsis}`}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      void updateSheetMeta(activeRelPath, {
                        synopsis: val || null,
                        clear_synopsis: val === '',
                      });
                    }}
                    placeholder={t('Brief scene summary for Card Board…')}
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)] outline-none resize-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {t('Bibliography (.bib)')}
                  </span>
                  <input
                    type="text"
                    disabled={isMalformed}
                    data-testid="inspector-bib-input"
                    defaultValue={bibliography}
                    key={`bib-${activeRelPath}-${bibliography}`}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      void updateSheetMeta(activeRelPath, {
                        bibliography: val || null,
                        clear_bibliography: val === '',
                      });
                    }}
                    placeholder="references.bib"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2 py-1.5 text-[12px] text-[var(--ink-primary)] outline-none"
                  />
                </label>
              </>
            )}
          </div>
        )}

        {/* TAB 3: NOTES & INLINE COMMENTS */}
        {activeTab === 'notes' && (
          <div data-testid="inspector-notes-panel" className="space-y-4 text-[12px]">
            {!activeRelPath ? (
              <p className="text-[var(--ink-muted)]">{t('Select a sheet to view notes')}</p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {t('Sheet Notes')}
                    </span>
                    <button
                      type="button"
                      data-testid="inspector-save-notes-btn"
                      onClick={() => void saveSheetNotes(activeRelPath, notesDraft)}
                      className="text-[11px] text-[var(--clio-accent)] hover:underline"
                    >
                      {t('Save')}
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    data-testid="inspector-notes-textarea"
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={() => void saveSheetNotes(activeRelPath, notesDraft)}
                    placeholder={t('Private notes attached to this sheet…')}
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2.5 py-2 text-[12px] text-[var(--ink-primary)] outline-none resize-y"
                  />
                </div>

                <div
                  style={{ borderColor: 'var(--border-hairline)' }}
                  className="border-t pt-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {t('Inline Comments')}
                    </span>
                    <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                      {annotations.length}
                    </span>
                  </div>
                  {annotations.length === 0 ? (
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {t('No %%comments%% or {++notes++} in this sheet')}
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {annotations.map((ann, idx) => (
                        <li key={`${ann.offset}-${idx}`}>
                          <button
                            type="button"
                            data-testid={`inspector-annotation-${idx}`}
                            onClick={() => jumpToEditorOffset(ann.offset)}
                            style={{ backgroundColor: 'var(--bg-hover)' }}
                            className="w-full text-left rounded-[6px] px-2.5 py-1.5 hover:brightness-95 transition-all flex items-start gap-1.5"
                          >
                            <MessageSquare className="w-3 h-3 mt-0.5 text-[var(--clio-accent)] shrink-0" />
                            <span className="line-clamp-2 text-[11px] text-[var(--ink-primary)]">
                              {ann.text}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: SNAPSHOTS */}
        {activeTab === 'snapshots' && (
          <div data-testid="inspector-snapshots-panel" className="space-y-3 text-[12px]">
            {!activeRelPath ? (
              <p className="text-[var(--ink-muted)]">{t('Select a sheet to view saved versions')}</p>
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void takeManualSnapshot(activeRelPath, snapLabel.trim() || null).then((ok) => {
                      if (ok) setSnapLabel('');
                    });
                  }}
                  className="space-y-2"
                >
                  <input
                    type="text"
                    data-testid="snapshot-label-input"
                    value={snapLabel}
                    onChange={(e) => setSnapLabel(e.target.value)}
                    placeholder={t('Optional label…')}
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    className="w-full rounded-[6px] border px-2 py-1 text-[12px] text-[var(--ink-primary)] outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="take-snapshot-btn"
                    style={{ backgroundColor: 'var(--clio-accent)' }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] font-medium text-white hover:brightness-95"
                  >
                    <Camera className="w-3.5 h-3.5 stroke-[1.75]" />
                    <span>{t('Save Version')}</span>
                  </button>
                </form>

                {snapshots.length === 0 ? (
                  <p className="text-[11px] text-[var(--ink-muted)] pt-2">
                    {t('No saved versions for this sheet yet')}
                  </p>
                ) : (
                  <ul className="space-y-1.5 pt-1">
                    {snapshots.map((snap) => (
                      <li key={snap.id}>
                        <button
                          type="button"
                          data-testid={`snapshot-item-${snap.id}`}
                          onClick={() => void openSnapshotDiff(activeRelPath, snap.id)}
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                          }}
                          className="w-full text-left rounded-[6px] border px-2.5 py-2 hover:border-[var(--clio-accent)] transition-colors space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-medium text-[11px] text-[var(--ink-primary)] truncate">
                              {snap.label || snap.kind}
                            </span>
                            <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                              {formatNumber(snap.word_count)}w
                            </span>
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                            {snap.created_at_utc.slice(0, 16).replace('T', ' ')} UTC
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <SnapshotDiffModal
        diff={activeDiff}
        relPath={activeDiffRelPath}
        onClose={closeSnapshotDiff}
        onRestore={restoreSnapshot}
      />
    </aside>
  );
});
