import { type Extension, Facet } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

interface QuotePair {
  openDouble: string;
  closeDouble: string;
  openSingle: string;
  closeSingle: string;
}

const DEFAULT_QUOTES: QuotePair = {
  openDouble: '“',
  closeDouble: '”',
  openSingle: '‘',
  closeSingle: '’',
};

const QUOTE_STYLES: Record<string, QuotePair> = {
  en: DEFAULT_QUOTES,
  es: DEFAULT_QUOTES,
  pt: DEFAULT_QUOTES,
  'pt-pt': DEFAULT_QUOTES,
  it: DEFAULT_QUOTES,
  tr: DEFAULT_QUOTES,
  vi: DEFAULT_QUOTES,
  ko: DEFAULT_QUOTES,
  nl: DEFAULT_QUOTES,
  de: { openDouble: '„', closeDouble: '“', openSingle: '‚', closeSingle: '‘' },
  'de-ch': { openDouble: '«', closeDouble: '»', openSingle: '‹', closeSingle: '›' },
  fr: { openDouble: '«\u00A0', closeDouble: '\u00A0»', openSingle: '‘', closeSingle: '’' },
  'fr-ca': { openDouble: '«\u00A0', closeDouble: '\u00A0»', openSingle: '‘', closeSingle: '’' },
  ru: { openDouble: '«', closeDouble: '»', openSingle: '„', closeSingle: '“' },
  uk: { openDouble: '«', closeDouble: '»', openSingle: '„', closeSingle: '“' },
  pl: { openDouble: '„', closeDouble: '”', openSingle: '‚', closeSingle: '’' },
  hu: { openDouble: '„', closeDouble: '”', openSingle: '»', closeSingle: '«' },
  ro: { openDouble: '„', closeDouble: '”', openSingle: '«', closeSingle: '»' },
  el: { openDouble: '«', closeDouble: '»', openSingle: '‘', closeSingle: '’' },
};

export interface SmartTypographyConfig {
  enabled: boolean;
  locale: string;
}

const smartTypographyConfigFacet = Facet.define<SmartTypographyConfig, SmartTypographyConfig>({
  combine: (values) => values[values.length - 1] ?? { enabled: true, locale: 'en' },
});

function resolveQuotePair(locale: string): QuotePair {
  const lower = locale.toLowerCase();
  if (QUOTE_STYLES[lower]) return QUOTE_STYLES[lower];
  const base = lower.split('-')[0];
  return QUOTE_STYLES[base] ?? DEFAULT_QUOTES;
}

function isInsideFencedCodeBlock(view: EditorView, pos: number): boolean {
  const targetLine = view.state.doc.lineAt(pos).number;
  let inside = false;
  for (let ln = 1; ln <= targetLine; ln++) {
    const text = view.state.doc.line(ln).text.trimStart();
    if (text.startsWith('```')) {
      if (ln === targetLine) return true;
      inside = !inside;
    }
  }
  return inside;
}

function handleSmartInput(
  view: EditorView,
  from: number,
  to: number,
  text: string,
): boolean {
  const config = view.state.facet(smartTypographyConfigFacet);
  if (!config.enabled) return false;
  if (view.composing) return false;
  if (from !== to || text.length !== 1) return false;
  if (isInsideFencedCodeBlock(view, from)) return false;

  const { doc } = view.state;
  const line = doc.lineAt(from);
  const beforeOnLine = doc.sliceString(line.from, from);

  // LitRPG fenced block trigger: [[ at start of line
  if (text === '[' && beforeOnLine === '[') {
    view.dispatch({
      changes: { from: line.from, to: from, insert: '```\n\n```' },
      selection: { anchor: line.from + 4 },
      userEvent: 'input.type',
    });
    return true;
  }

  // Dashes: -- -> em dash (or en dash in German, third - -> em dash)
  if (text === '-') {
    const isGerman = config.locale.toLowerCase().startsWith('de');
    if (beforeOnLine.endsWith('-')) {
      const replacement = isGerman ? '–' : '—';
      view.dispatch({
        changes: { from: from - 1, to: from, insert: replacement },
        selection: { anchor: from },
        userEvent: 'input.type',
      });
      return true;
    }
    if (isGerman && beforeOnLine.endsWith('–')) {
      view.dispatch({
        changes: { from: from - 1, to: from, insert: '—' },
        selection: { anchor: from },
        userEvent: 'input.type',
      });
      return true;
    }
  }

  // Ellipsis: ... -> …
  if (text === '.' && beforeOnLine.endsWith('..')) {
    view.dispatch({
      changes: { from: from - 2, to: from, insert: '…' },
      selection: { anchor: from - 1 },
      userEvent: 'input.type',
    });
    return true;
  }

  // Smart double & single quotes
  if (text === '"' || text === "'") {
    const quotes = resolveQuotePair(config.locale);
    const prevChar = beforeOnLine.slice(-1);
    const isOpening = prevChar === '' || /[\s([{—–¿¡]/.test(prevChar);
    const replacement =
      text === '"'
        ? isOpening
          ? quotes.openDouble
          : quotes.closeDouble
        : isOpening
          ? quotes.openSingle
          : quotes.closeSingle;

    view.dispatch({
      changes: { from, to, insert: replacement },
      selection: { anchor: from + replacement.length },
      userEvent: 'input.type',
    });
    return true;
  }

  return false;
}

export function applySmartInputForTest(
  view: EditorView,
  from: number,
  to: number,
  text: string,
): boolean {
  return handleSmartInput(view, from, to, text);
}

export function smartTypographyExtension(config: SmartTypographyConfig): Extension {
  return [
    smartTypographyConfigFacet.of(config),
    EditorView.inputHandler.of((view, from, to, text) => handleSmartInput(view, from, to, text)),
  ];
}
