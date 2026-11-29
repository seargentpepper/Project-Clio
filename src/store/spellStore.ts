import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clioBridge,
  type SpellIssue,
  type SpellLanguageInfo,
} from '../bridge/clioBridge';
import {
  jumpToEditorOffset,
  replaceEditorRange,
  setEditorSpellMarks,
} from '../editor/editorActions';
import { t } from '../i18n';
import { useAppStore } from './appStore';
import { useEditorStore } from './editorStore';

export interface SpellState {
  active: boolean;
  checking: boolean;
  relPath: string | null;
  lang: string;
  dictionarySource: string;
  availableLanguages: SpellLanguageInfo[];
  issues: SpellIssue[];
  ignoredWords: string[];
  selectedIndex: number;
  runSpellCheck: (overrideLang?: string) => Promise<void>;
  setLanguage: (lang: string) => Promise<void>;
  selectIssue: (index: number) => void;
  nextIssue: () => void;
  prevIssue: () => void;
  replaceCurrentWith: (replacement: string) => Promise<void>;
  ignoreCurrent: () => void;
  learnCurrent: () => Promise<void>;
  closeSpellCheck: () => void;
  reset: () => void;
}

function syncMarks(issues: SpellIssue[]): void {
  setEditorSpellMarks(
    issues.map((item) => ({
      from: item.from_utf16,
      to: item.to_utf16,
    })),
  );
}

export const useSpellStore = create<SpellState>((set, get) => ({
  active: false,
  checking: false,
  relPath: null,
  lang: 'en',
  dictionarySource: 'builtin',
  availableLanguages: [],
  issues: [],
  ignoredWords: [],
  selectedIndex: 0,

  runSpellCheck: async (overrideLang) => {
    const editor = useEditorStore.getState();
    const relPath = editor.relPath;
    if (!relPath) {
      toast.info(t('Open a sheet first to check spelling'), { duration: 2500 });
      return;
    }

    await editor.flushActiveSheet();

    const targetLang = overrideLang || get().lang || useAppStore.getState().locale || 'en';
    set({ active: true, checking: true, relPath });

    const [langsRes, checkRes] = await Promise.all([
      get().availableLanguages.length > 0
        ? Promise.resolve({ status: 'ok' as const, data: get().availableLanguages })
        : clioBridge.spellListLanguages(),
      clioBridge.spellCheckSheet(relPath, targetLang),
    ]);

    const availableLanguages =
      langsRes.status === 'ok' ? langsRes.data : get().availableLanguages;

    if (checkRes.status === 'error') {
      set({ checking: false, availableLanguages });
      toast.error(t(checkRes.error.user_key) || checkRes.error.message, { duration: 4000 });
      return;
    }

    const ignoredSet = new Set(get().ignoredWords.map((w) => w.toLowerCase()));
    const filtered = checkRes.data.issues.filter(
      (item) => !ignoredSet.has(item.word.toLowerCase()),
    );

    syncMarks(filtered);
    set({
      active: true,
      checking: false,
      relPath,
      lang: checkRes.data.lang,
      dictionarySource: checkRes.data.dictionary_source,
      availableLanguages,
      issues: filtered,
      selectedIndex: 0,
    });

    if (filtered.length > 0) {
      jumpToEditorOffset(filtered[0].from_utf16);
    }
  },

  setLanguage: async (lang: string) => {
    set({ lang });
    await get().runSpellCheck(lang);
  },

  selectIssue: (index: number) => {
    const { issues } = get();
    if (issues.length === 0) return;
    const clamped = ((index % issues.length) + issues.length) % issues.length;
    set({ selectedIndex: clamped });
    jumpToEditorOffset(issues[clamped].from_utf16);
  },

  nextIssue: () => {
    const { selectedIndex } = get();
    get().selectIssue(selectedIndex + 1);
  },

  prevIssue: () => {
    const { selectedIndex } = get();
    get().selectIssue(selectedIndex - 1);
  },

  replaceCurrentWith: async (replacement: string) => {
    const { issues, selectedIndex, lang } = get();
    const current = issues[selectedIndex];
    if (!current) return;

    const replaced = replaceEditorRange(current.from_utf16, current.to_utf16, replacement);
    if (!replaced) {
      toast.warning(t('Sheet is read-only — cannot replace spelling'), { duration: 3000 });
      return;
    }
    await get().runSpellCheck(lang);
  },

  ignoreCurrent: () => {
    const { issues, selectedIndex, ignoredWords } = get();
    const current = issues[selectedIndex];
    if (!current) return;

    const nextIgnored = [...ignoredWords, current.word.toLowerCase()];
    const remaining = issues.filter(
      (i) => i.word.toLowerCase() !== current.word.toLowerCase(),
    );
    const nextIdx = remaining.length > 0 ? Math.min(selectedIndex, remaining.length - 1) : 0;
    syncMarks(remaining);
    set({ ignoredWords: nextIgnored, issues: remaining, selectedIndex: nextIdx });
    if (remaining[nextIdx]) {
      jumpToEditorOffset(remaining[nextIdx].from_utf16);
    }
  },

  learnCurrent: async () => {
    const { issues, selectedIndex } = get();
    const current = issues[selectedIndex];
    if (!current) return;

    const res = await clioBridge.spellLearn(current.word);
    if (res.status === 'error') {
      toast.error(t(res.error.user_key) || res.error.message, { duration: 3500 });
      return;
    }

    const remaining = issues.filter(
      (i) => i.word.toLowerCase() !== current.word.toLowerCase(),
    );
    const nextIdx = remaining.length > 0 ? Math.min(selectedIndex, remaining.length - 1) : 0;
    syncMarks(remaining);
    set({ issues: remaining, selectedIndex: nextIdx });
    toast.success(`${t('Added to dictionary')}: ${current.word}`, { duration: 2500 });
    if (remaining[nextIdx]) {
      jumpToEditorOffset(remaining[nextIdx].from_utf16);
    }
  },

  closeSpellCheck: () => {
    setEditorSpellMarks([]);
    set({ active: false, checking: false, issues: [], selectedIndex: 0 });
  },

  reset: () => {
    setEditorSpellMarks([]);
    set({
      active: false,
      checking: false,
      relPath: null,
      lang: 'en',
      dictionarySource: 'builtin',
      availableLanguages: [],
      issues: [],
      ignoredWords: [],
      selectedIndex: 0,
    });
  },
}));
