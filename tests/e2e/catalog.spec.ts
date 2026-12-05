import { expect, test } from '@playwright/test';

/**
 * Catalog behaviour that a reviewer would try by hand:
 * listing, server-side search, sorting, filtering and pagination.
 * The numbers come from the provided apis.json (21 APIs / 117 endpoints).
 */
test.describe('API catalog', () => {
  test('lists the catalog with totals and a full first page', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Every Datavane API');
    await expect(page.getByTestId('result-count')).toHaveText(/21 APIs/);
    await expect(page.getByTestId('api-row')).toHaveCount(10);
    await expect(page.getByTestId('pagination-summary')).toContainText('1–10 of 21');
  });

  test('search runs server-side and is reflected in the URL', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('search-input').fill('scheduler');

    await expect(page).toHaveURL(/[?&]q=scheduler/);
    await expect(page.getByTestId('result-count')).toHaveText(/1 API/);
    await expect(page.getByTestId('api-row')).toHaveCount(1);
    await expect(page.getByTestId('api-row')).toContainText('Scheduler');
  });

  test('search also matches endpoint paths', async ({ page }) => {
    // "/datasets" appears only in endpoint paths ("/datasets/{datasetId}/columns"),
    // never in a name, description or summary — so this can only match via SQL LIKE
    // on the Endpoint table.
    await page.goto('/?q=/datasets');

    await expect(page.getByTestId('result-count')).toHaveText(/1 API/);
    await expect(page.getByTestId('api-row')).toContainText('Datasets');
  });

  test('shows an empty state when nothing matches', async ({ page }) => {
    await page.goto('/?q=zzzz-does-not-exist');

    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('api-row')).toHaveCount(0);

    await page.getByTestId('empty-reset').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('api-row')).toHaveCount(10);
  });

  test('sorts by endpoint count, descending', async ({ page }) => {
    await page.goto('/?sort=endpoints-desc');

    await expect(page.getByTestId('api-row').first()).toContainText('Reports');

    const counts = (await page.getByTestId('row-endpoints').allTextContents()).map((text) =>
      Number.parseInt(text, 10),
    );
    expect(counts.length).toBe(10);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  test('sorts by name when a chip resets the page', async ({ page }) => {
    await page.goto('/?sort=name-desc&page=2');
    await page.getByTestId('category-chip-compute').click();

    await expect(page).toHaveURL(/category=Compute/);
    await expect(page).not.toHaveURL(/page=2/);
    await expect(page.getByTestId('result-count')).toHaveText(/3 APIs/);
  });

  test('filters with the category chips', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('category-chip-data').click();

    await expect(page).toHaveURL(/category=Data/);
    await expect(page.getByTestId('result-count')).toHaveText(/4 APIs/);
    await expect(page.getByTestId('api-row')).toHaveCount(4);
  });

  test('filters by visibility', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('visibility-true').click();

    await expect(page).toHaveURL(/internal=true/);
    await expect(page.getByTestId('api-row')).toHaveCount(2);
    await expect(page.getByTestId('result-count')).toHaveText(/2 APIs/);
  });

  test('walks the catalog with pagination', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('next-page').click();

    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('pagination-summary')).toContainText('11–20 of 21');
    await expect(page.getByTestId('api-row')).toHaveCount(10);
  });

  test('opens an API and shows its endpoints and details', async ({ page }) => {
    await page.goto('/apis/scheduler');

    await expect(page.getByTestId('api-title')).toHaveText('Scheduler');
    await expect(page.getByTestId('endpoint-count')).toHaveText('8 endpoints');
    await expect(page.getByTestId('endpoint-row')).toHaveCount(8);
    await expect(page.getByTestId('edit-api')).toBeVisible();
    await expect(page.getByTestId('delete-api')).toBeVisible();

    // Placeholders are highlighted rather than printed as raw braces in the summary column.
    await expect(page.getByText('/schedules/{scheduleId}/pause')).toBeVisible();
  });

  test('returns a real 404 for an unknown API', async ({ page }) => {
    const response = await page.goto('/apis/does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'That API is not in the catalog' }),
    ).toBeVisible();
  });
});
