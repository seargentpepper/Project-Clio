import { expect, test } from '@playwright/test';

test.describe('Clio Stage 1 Workspace E2E (T-115)', () => {
  for (const vp of [
    { width: 1024, height: 640 },
    { width: 1440, height: 900 },
  ]) {
    test(`opens folder, navigates sheets, creates sheet without overflow at ${vp.width}x${vp.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(vp);
      await page.goto('/');

      // Assertion 1: Initial empty state exposes Open Folder button
      const openBtn = page.getByTestId('open-folder-btn');
      await expect(openBtn).toBeVisible();

      // Assertion 2: Opening workspace populates folder tree, sheet cards and live preview
      await openBtn.click();
      await expect(page.getByTestId('folder-node-Act 1')).toBeVisible();
      await expect(page.getByTestId('sheet-card-Act 1/Scenes/01-arrival.md')).toBeVisible();
      await expect(page.getByTestId('editor-stage')).toContainText('Arrival at the Station');

      // Navigate to second sheet
      await page.getByTestId('sheet-card-Act 1/Scenes/02-harbor.md').click();
      await expect(page.getByTestId('editor-stage')).toContainText('Harbor Lights');

      // Assertion 3: Create a new sheet and verify zero horizontal overflow across panel toggles
      await page.getByTestId('new-sheet-btn').click();
      const input = page.getByTestId('new-sheet-input');
      await expect(input).toBeVisible();
      await input.fill('Chapter 3');
      await input.press('Enter');

      await expect(page.getByTestId('sheet-card-Chapter 3.md')).toBeVisible();
      await expect(page.getByTestId('editor-stage')).toContainText('Chapter 3');

      await page.getByTestId('toggle-inspector-btn').click();
      await expect(page.getByTestId('inspector-drawer')).toBeVisible();

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(noOverflow).toBe(true);
    });
  }
});
