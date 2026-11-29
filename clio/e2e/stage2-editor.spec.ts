import { expect, test } from '@playwright/test';

test.describe('Stage 2 Hybrid CodeMirror 6 Editor E2E (T-213)', () => {
  test('edits sheet live, updates tabular word count, flushes on Ctrl+S, and applies Ctrl+K editor preferences', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Open demo workspace
    await page.getByTestId('open-folder-btn').click();
    await expect(page.getByTestId('editor-canvas')).toBeVisible();
    await expect(page.getByTestId('editor-status-pill')).toBeVisible();

    const beforeWords = await page.getByTestId('editor-word-count').textContent();

    // Click inside CodeMirror content and type new words
    const cmContent = page.locator('[data-testid="editor-canvas"] .cm-content');
    await cmContent.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' palabras nuevas escritas en vivo');

    await expect(page.getByTestId('editor-word-count')).not.toHaveText(beforeWords ?? '');

    // Flush immediately with Ctrl+S
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('editor-status-pill')).toHaveAttribute(
      'data-save-status',
      'saved',
    );

    // Open Command Palette (Ctrl+K) and switch Page Width to Wide
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-palette-dialog')).toBeVisible();
    await page.getByTestId('command-palette-input').fill('Page Width: Wide');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('editor-stage')).toHaveAttribute('data-page-width', 'wide');
  });
});
