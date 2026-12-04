import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { setActiveLocale, t } from '../i18n';
import { SHORTCUTS_CATALOG } from '../lib/shortcutsCatalog';

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'locales') continue;
      walkSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.test.tsx')) {
      out.push(full);
    }
  }
  return out;
}

describe('T-908 Automated i18n coverage, zero-jargon & shortcut parity audit', () => {
  it('has 0 missing active t() keys in es.json and en.json, and 0 opaque jargon in active translated outputs', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const esJson = JSON.parse(
      fs.readFileSync(path.join(srcRoot, 'i18n/locales/es.json'), 'utf8'),
    ) as Record<string, unknown>;
    const enJson = JSON.parse(
      fs.readFileSync(path.join(srcRoot, 'i18n/locales/en.json'), 'utf8'),
    ) as Record<string, unknown>;
    const indexSrc = fs.readFileSync(path.join(srcRoot, 'i18n/index.ts'), 'utf8');

    const files = walkSourceFiles(srcRoot);
    const activeKeys = new Set<string>();
    const tPattern = /\bt\(\s*'([^']+)'/g;

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      let match: RegExpExecArray | null = tPattern.exec(content);
      while (match !== null) {
        activeKeys.add(match[1]);
        match = tPattern.exec(content);
      }
    }

    const missingInEs: string[] = [];
    const missingInEn: string[] = [];
    const jargonHits: Array<{ locale: string; key: string; val: string }> = [];
    const jargonRe = /\b(Glue|Darlings|Corkboard|Scrivenings)\b/i;

    for (const key of activeKeys) {
      const hasEs = key in esJson || indexSrc.includes(`'${key}':`) || indexSrc.includes(`${key}:`);
      if (!hasEs) missingInEs.push(key);
      if (!(key in enJson)) missingInEn.push(key);

      setActiveLocale('es');
      const esVal = t(key);
      if (jargonRe.test(esVal)) {
        jargonHits.push({ locale: 'es', key, val: esVal });
      }

      setActiveLocale('en');
      const enVal = t(key);
      if (jargonRe.test(enVal)) {
        jargonHits.push({ locale: 'en', key, val: enVal });
      }
    }

    expect(missingInEs).toEqual([]);
    expect(missingInEn).toEqual([]);
    expect(jargonHits).toEqual([]);
  });

  it('has 0 "About NEO" or "Quit NEO" legacy strings across all 19+ locale JSON files', () => {
    const localesDir = path.resolve(process.cwd(), 'src/i18n/locales');
    const legacyHits: string[] = [];
    for (const file of fs.readdirSync(localesDir)) {
      if (!file.endsWith('.json')) continue;
      const content = fs.readFileSync(path.join(localesDir, file), 'utf8');
      if (/"About NEO"|"Quit NEO"/.test(content)) {
        legacyHits.push(file);
      }
    }
    expect(legacyHits).toEqual([]);
  });

  it('covers every ShortcutEntry labelKey in both en and es translations', () => {
    for (const entry of Object.values(SHORTCUTS_CATALOG)) {
      setActiveLocale('es');
      expect(t(entry.labelKey).length).toBeGreaterThan(0);
      setActiveLocale('en');
      expect(t(entry.labelKey).length).toBeGreaterThan(0);
    }
  });
});
