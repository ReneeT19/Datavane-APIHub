import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Automated WCAG 2.2 A/AA scan (axe-core) for the three screens that carry the most
 * markup: the catalog, an API detail page and the editor. Both colour schemes are
 * scanned because the tokens are duplicated for dark mode.
 *
 * Manual checks still apply (see README "Accessibility"), but this catches the
 * regressions that are easy to introduce with a token or markup change.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  return results.violations.map(
    (violation) =>
      `${violation.id} [${violation.impact}] ${violation.help} → ${violation.nodes.length} node(s): ` +
      violation.nodes.map((node) => node.target.join(' ')).join(' | '),
  );
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme} theme)`, () => {
    test.use({ colorScheme: scheme });

    test('catalog has no WCAG A/AA violations', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('api-card').first()).toBeVisible();

      expect(await violations(page)).toEqual([]);
    });

    test('API detail page has no WCAG A/AA violations', async ({ page }) => {
      await page.goto('/apis/scheduler');
      await expect(page.getByTestId('endpoint-row').first()).toBeVisible();

      expect(await violations(page)).toEqual([]);
    });
  });
}

test('API editor has no WCAG A/AA violations', async ({ page }) => {
  await page.goto('/apis/new');
  await expect(page.getByTestId('name-input')).toBeVisible();

  expect(await violations(page)).toEqual([]);
});
