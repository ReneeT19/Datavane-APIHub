import { expect, test } from '@playwright/test';

/**
 * Catalog behaviour a reviewer would try by hand: cards, server-side search,
 * sorting, category sidebar, filters, pagination, the list view and the detail page.
 * The numbers come from the provided apis.json (21 APIs / 117 endpoints / 6 categories).
 */
test.describe('API catalog', () => {
  test('lists the catalog as cards with totals', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: 'API catalog' })).toBeVisible();
    await expect(page.getByTestId('result-count')).toHaveText(/21 APIs/);
    await expect(page.getByTestId('api-card')).toHaveCount(10);
    await expect(page.getByTestId('pagination-summary')).toContainText('1–10 of 21');
  });

  test('cards show the full description and a real endpoint preview', async ({ page }) => {
    await page.goto('/?q=scheduler');

    const card = page.getByTestId('api-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Run jobs on a schedule or when a trigger fires.');
    await expect(card).toContainText('8 endpoints');
    // The first three endpoints in author order, not alphabetically.
    await expect(card).toContainText('/schedules');
    await expect(card).toContainText('+ 5 more endpoints');
  });

  test('search runs server-side and is reflected in the URL', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('search-input').fill('scheduler');

    await expect(page).toHaveURL(/[?&]q=scheduler/);
    await expect(page.getByTestId('result-count')).toHaveText(/1 API/);
    await expect(page.getByTestId('api-card')).toHaveCount(1);
    await expect(page.getByTestId('api-card')).toContainText('Scheduler');
  });

  test('search also matches endpoint paths', async ({ page }) => {
    // "/datasets" appears only in endpoint paths, never in a name or description.
    await page.goto('/?q=/datasets');

    await expect(page.getByTestId('result-count')).toHaveText(/1 API/);
    await expect(page.getByTestId('api-card')).toContainText('Datasets');
  });

  test('shows an empty state when nothing matches', async ({ page }) => {
    await page.goto('/?q=zzzz-does-not-exist');

    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('api-card')).toHaveCount(0);

    await page.getByTestId('empty-reset').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('api-card')).toHaveCount(10);
  });

  test('sorts by endpoint count, descending', async ({ page }) => {
    await page.goto('/?sort=endpoints-desc');

    await expect(page.getByTestId('api-card').first()).toContainText('Reports');

    const counts = (await page.getByTestId('card-endpoint-count').allTextContents()).map((text) =>
      Number.parseInt(text, 10),
    );
    expect(counts.length).toBe(10);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  test('filters by HTTP method', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('method-select').selectOption('DELETE');

    await expect(page).toHaveURL(/method=DELETE/);
    // 11 APIs expose at least one DELETE endpoint in the provided data.
    await expect(page.getByTestId('result-count')).toHaveText(/11 APIs/);
    await expect(page.getByTestId('pagination-summary')).toContainText('1–10 of 11');
  });

  test('filters with the category sidebar', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('category-link-data').click();

    await expect(page).toHaveURL(/category=Data/);
    await expect(page.getByRole('heading', { level: 2, name: 'Data' })).toBeVisible();
    await expect(page.getByTestId('result-count')).toHaveText(/4 APIs/);
    await expect(page.getByTestId('api-card')).toHaveCount(4);
  });

  test('changing category resets pagination', async ({ page }) => {
    await page.goto('/?sort=name-desc&page=2');
    await page.getByTestId('category-link-compute').click();

    await expect(page).toHaveURL(/category=Compute/);
    await expect(page).not.toHaveURL(/page=2/);
    await expect(page.getByTestId('result-count')).toHaveText(/3 APIs/);
  });

  test('filters by visibility', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('visibility-true').click();

    await expect(page).toHaveURL(/internal=true/);
    await expect(page.getByTestId('api-card')).toHaveCount(2);
    await expect(page.getByTestId('result-count')).toHaveText(/2 APIs/);
  });

  test('walks the catalog with pagination', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('next-page').click();

    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('pagination-summary')).toContainText('11–20 of 21');
    await expect(page.getByTestId('api-card')).toHaveCount(10);
  });

  test('switches between cards and the list view', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('view-list').click();

    await expect(page).toHaveURL(/view=list/);
    await expect(page.getByTestId('api-row')).toHaveCount(10);
    await expect(page.getByTestId('api-card')).toHaveCount(0);

    await page.getByTestId('view-cards').click();

    await expect(page).not.toHaveURL(/view=list/);
    await expect(page.getByTestId('api-card')).toHaveCount(10);
  });

  test('opens an API and shows its endpoints in author order', async ({ page }) => {
    await page.goto('/apis/scheduler');

    await expect(page.getByTestId('api-title')).toHaveText('Scheduler');
    await expect(page.getByTestId('endpoint-count')).toHaveText('8 endpoints');
    await expect(page.getByTestId('endpoint-row')).toHaveCount(8);

    // Position column + highlighted placeholder: the fixture order is preserved.
    const firstRow = page.getByTestId('endpoint-row').first();
    await expect(firstRow).toContainText('1');
    await expect(firstRow).toContainText('/schedules');
    await expect(page.getByTestId('edit-api')).toBeVisible();
    await expect(page.getByTestId('delete-api')).toBeVisible();
  });

  test('links from a detail page back to its category', async ({ page }) => {
    await page.goto('/apis/model-registry');
    await page.getByTestId('detail-category').click();

    await expect(page).toHaveURL(/category=Analytics/);
    await expect(page.getByTestId('result-count')).toHaveText(/5 APIs/);
  });

  test('returns a real 404 for an unknown API', async ({ page }) => {
    const response = await page.goto('/apis/does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'That API is not in the catalog' }),
    ).toBeVisible();
  });

  test('lays out without horizontal overflow on desktop and mobile', async ({ page }) => {
    for (const width of [1440, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow, `document overflows at ${width}px`).toBeLessThanOrEqual(1);
      await expect(page.getByTestId('api-card').first()).toBeVisible();
    }
  });
});
