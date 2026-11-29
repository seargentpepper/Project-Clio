import { expect, test } from '@playwright/test';

const DESKTOP_VIEWPORTS = [
  { width: 1024, height: 640 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test.describe('REQ-002 & REQ-001 Desktop horizontal shell E2E verification', () => {
  test('shell_renders_three_horizontal_columns_without_overflow_across_desktop_viewports', async ({
    page,
  }) => {
    for (const vp of DESKTOP_VIEWPORTS) {
      await page.setViewportSize(vp);

      const navStart = Date.now();
      await page.goto('/');
      await expect(page.getByTestId('workbench-columns')).toBeVisible({ timeout: 2000 });
      const hydrationMs = Date.now() - navStart;
      expect(hydrationMs).toBeLessThan(500);

      // Open Inspector as well (all 4 horizontal columns active simultaneously)
      await page.keyboard.press('Control+Digit4');
      await expect(page.getByTestId('inspector-drawer')).toBeVisible();

      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const row = document.querySelector('[data-testid="workbench-columns"]');
        const rowStyle = row ? window.getComputedStyle(row) : null;
        const titlebar = document.querySelector('[data-testid="clio-titlebar"]');
        const titleRect = titlebar?.getBoundingClientRect();
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          flexDirection: rowStyle?.flexDirection ?? '',
          titleHeight: Math.round(titleRect?.height ?? 0),
        };
      });

      expect(metrics.titleHeight).toBe(44);
      expect(metrics.flexDirection).toBe('row');
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
    }
  });
});
