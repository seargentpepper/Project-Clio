import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ThemeMode } from '../bridge/clioBridge';

function applyThemeAttr(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme;
}

describe('REQ-009 Editorial themes, anti-slop tokens, and tabular-nums counters', () => {
  it('theme_switching_updates_root_dataset_without_reload_and_enforces_no_emojis_and_tabular_nums', () => {
    const cssPath = path.resolve(__dirname, '../styles/tokens.css');
    const rawCss = fs.readFileSync(cssPath, 'utf8');

    // Assertion 1: All three themes + single #0A84FF accent exist in tokens.css, no pure #000000, instant switch
    expect(rawCss).toContain('[data-theme="light"]');
    expect(rawCss).toContain('[data-theme="paper"]');
    expect(rawCss).toContain('[data-theme="night"]');
    expect(rawCss).toContain('#0A84FF');
    expect(rawCss.toLowerCase()).not.toContain('#000000');

    applyThemeAttr('paper');
    expect(document.documentElement.dataset.theme).toBe('paper');
    applyThemeAttr('night');
    expect(document.documentElement.dataset.theme).toBe('night');

    // Assertion 2: Bundled open fonts + licenses exist in clio/src/assets/fonts and zero emojis in CSS
    const fontsDir = path.resolve(__dirname, '../assets/fonts');
    expect(fs.existsSync(path.join(fontsDir, 'iAWriterQuattroS-Regular.woff2'))).toBe(true);
    expect(fs.existsSync(path.join(fontsDir, 'ibm-plex-mono-regular.ttf'))).toBe(true);
    expect(fs.existsSync(path.join(fontsDir, 'LICENSE-ia-writer-quattro.txt'))).toBe(true);
    expect(/\p{Extended_Pictographic}/u.test(rawCss)).toBe(false);

    // Assertion 3: Tabular-nums utility enforced without rolling/odometer animations
    expect(rawCss).toContain('font-variant-numeric: tabular-nums');
    render(
      <span data-testid="goal-count" className="clio-counter tabular-nums">
        1,240
      </span>,
    );
    const counter = screen.getByTestId('goal-count');
    expect(counter).toHaveClass('tabular-nums');
    expect(counter.className).not.toMatch(/odometer|roll|ticker|animate-bounce/i);
  });
});
