import { describe, expect, it } from 'vitest';
import {
  getActiveLocale,
  getSupportedLocales,
  setActiveLocale,
  t,
} from '../i18n';

describe('REQ-010 i18nloads all 19 locales with regional->base->en fallback', () => {
  it('i18n_loads_all_19_locales_with_regional_to_base_to_english_fallback', () => {
    // Assertion 1: All 19 migrated catalogs load with valid native _meta.name
    const locales = getSupportedLocales();
    expect(locales).toHaveLength(19);
    expect(locales.every((item) => item.code.length >= 2 && item.name.length > 0)).toBe(true);

    // Assertion 2: Regional -> Base -> English fallback chain (fr-CA -> fr -> en -> key)
    const active = setActiveLocale('fr-CA');
    expect(active).toBe('fr-CA');
    // Key present in fr.json (base) must resolve in French even when absent in fr-CA.json
    expect(t('Library')).toBe('Bibliothèque');
    // Key absent in both fr-CA and fr falls back cleanly to English source string
    expect(t('Untranslated fallback probe {n}', { n: 42 })).toBe(
      'Untranslated fallback probe 42',
    );

    // Assertion 3: Hot language switch without restarting process
    setActiveLocale('es');
    expect(getActiveLocale()).toBe('es');
    expect(t('Library')).toBe('Biblioteca');
    expect(t('Concentration Mode')).toBe('Modo Concentración');
  });
});
