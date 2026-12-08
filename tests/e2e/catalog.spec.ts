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

  test('the footer links the REST surface without claiming to be served by it', async ({
    page,
  }) => {
    await page.goto('/');

    // Links *to* the endpoints, opened in a new tab so a demo never loses the app.
    const restLink = page.getByTestId('footer-rest-api');
    await expect(restLink).toHaveAttribute('href', '/api/apis');
    await expect(restLink).toHaveAttribute('target', '_blank');

    const healthLink = page.getByTestId('footer-health');
    await expect(healthLink).toHaveAttribute('href', '/api/health');
    await expect(healthLink).toHaveAttribute('target', '_blank');

    // The old, inaccurate "this page's data comes from GET /api/apis" claim is gone:
    // reads are server-rendered in-process, so the page must not say otherwise.
    await expect(page.getByText(/data comes from/i)).toHaveCount(0);

    const footer = page.getByRole('navigation', { name: 'Developer endpoints' });
    await expect(footer).toBeVisible();
  });

  test('cards carry only discovery information', async ({ page }) => {
    await page.goto('/?q=scheduler');

    const card = page.getByTestId('api-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Compute');
    await expect(card).toContainText('Public');
    await expect(card).toContainText('Run jobs on a schedule or when a trigger fires.');
    await expect(card).toContainText('8 endpoints');

    // No endpoint previews, no method badges and no actions on the card itself.
    await expect(card.locator('code')).toHaveCount(0);
    await expect(card.getByRole('button')).toHaveCount(0);
    await expect(card).not.toContainText('/schedules');
    await expect(card).not.toContainText('GET');
    await expect(card).not.toContainText('Edit');
  });

  test('every card is a single link with an accessible name', async ({ page }) => {
    await page.goto('/?q=scheduler');

    const card = page.getByTestId('api-card');
    // A filtered view carries the catalog URL along as the return target.
    await expect(card).toHaveAttribute('href', /^\/apis\/scheduler\?from=/);
    // Visible text is the accessible name (WCAG 2.5.3), so no aria-label override.
    await expect(card).toHaveAccessibleName(/Scheduler/);
    await expect(card).toHaveAccessibleName(/8 endpoints/);
    await expect(card.getByRole('link')).toHaveCount(0);
  });

  test('clicking the card body opens the API detail page', async ({ page }) => {
    await page.goto('/?q=scheduler');

    // The description paragraph, not the name: the whole card is the target.
    await page.getByTestId('api-card').locator('p').click();

    await expect(page).toHaveURL(/\/apis\/scheduler(\?|$)/);
    await expect(page.getByTestId('api-title')).toHaveText('Scheduler');
  });

  test('a card can be reached and activated with the keyboard', async ({ page }) => {
    await page.goto('/?q=scheduler');

    const card = page.getByTestId('api-card');
    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.press('Tab');
      const focused = await card.evaluate((element) => element === document.activeElement);
      if (focused) break;
    }

    await expect(card).toBeFocused();
    const outlineStyle = await card.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outlineStyle).not.toBe('none');

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/apis\/scheduler(\?|$)/);
    await expect(page.getByTestId('api-title')).toHaveText('Scheduler');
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

  test('search also matches endpoint summaries', async ({ page }) => {
    // "Stop sharing" only exists as an endpoint summary in the Reports API.
    await page.goto('/?q=Stop%20sharing');

    await expect(page.getByTestId('result-count')).toHaveText(/1 API/);
    await expect(page.getByTestId('api-card')).toContainText('Reports');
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

  test('list-view details action opens the detail page with the return target', async ({
    page,
  }) => {
    await page.goto('/?category=Data&view=list');

    const detailsLink = page.getByTestId('api-row').first().getByTestId('api-row-details');
    await expect(detailsLink).toHaveText('View Details →');
    await expect(detailsLink).toHaveAttribute('href', /\/apis\/.+\?from=/);
    await detailsLink.click();

    await expect(page).toHaveURL(/\/apis\//);
    await expect(page).toHaveURL(/from=/);
  });

  test('opens an API and shows its endpoints in author order', async ({ page }) => {
    await page.goto('/apis/scheduler');

    await expect(page.getByTestId('api-title')).toHaveText('Scheduler');
    await expect(page.getByText('Run jobs on a schedule or when a trigger fires.')).toBeVisible();
    await expect(page.getByText('Public', { exact: true })).toBeVisible();
    await expect(page.getByText('Compute', { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId('endpoint-count')).toHaveText('8 endpoints');

    const rows = page.getByTestId('endpoint-row');
    await expect(rows).toHaveCount(8);

    // Position, method, path and summary of the first and last operation.
    await expect(rows.first()).toContainText('1');
    await expect(rows.first()).toContainText('GET');
    await expect(rows.first()).toContainText('/schedules');
    await expect(rows.first()).toContainText('List schedules');

    await expect(rows.last()).toContainText('/schedules/{scheduleId}/jobs');
    await expect(rows.last()).toContainText('List jobs started by a schedule');
  });

  test('detail page offers breadcrumb, edit, delete and a JSON link', async ({ page, request }) => {
    await page.goto('/apis/scheduler');

    // An explicit way back, in addition to the breadcrumb: no browser back arrow needed.
    await expect(page.getByTestId('back-button')).toBeVisible();
    await expect(page.getByTestId('back-button')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('back-to-catalog')).toBeVisible();
    await expect(page.getByTestId('edit-api')).toBeVisible();
    await expect(page.getByTestId('delete-api')).toBeVisible();

    const jsonLink = page.getByTestId('view-json');
    await expect(jsonLink).toHaveAttribute('href', '/api/apis/scheduler');

    // The link points at the real REST representation.
    const response = await request.get('/api/apis/scheduler');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.name).toBe('Scheduler');
    expect(body.data.endpoints).toHaveLength(8);
  });

  test('copies an endpoint path to the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/apis/scheduler');

    const firstRow = page.getByTestId('endpoint-row').first();
    const copyButton = firstRow.getByTestId('copy-path');

    // The accessible name says which path will be copied (WCAG 2.5.3: it also starts
    // with the visible label, "Copy").
    await expect(copyButton).toHaveAccessibleName('Copy path /schedules');

    await copyButton.click();

    await expect(copyButton).toContainText('Copied');
    await expect(copyButton).toHaveAttribute('aria-label', 'Copied path /schedules');
    // The result is announced, not only coloured.
    await expect(page.getByText('/schedules copied to the clipboard.')).toBeAttached();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/schedules');
  });

  test('links from a detail page back to its category', async ({ page }) => {
    await page.goto('/apis/model-registry');
    await page.getByTestId('detail-category').click();

    await expect(page).toHaveURL(/category=Analytics/);
    await expect(page.getByTestId('result-count')).toHaveText(/5 APIs/);
  });

  test('returning from a detail page restores search, filter, sort and page', async ({ page }) => {
    await page.goto('/?method=DELETE&sort=endpoints-desc&page=2');

    const card = page.getByTestId('api-card').first();
    const name = await card.getByTestId('card-name').innerText();
    await card.click();

    await expect(page.getByTestId('api-title')).toHaveText(name);

    // The explicit back button carries the same return target as the breadcrumb.
    const backButton = page.getByTestId('back-button');
    await expect(backButton).toBeVisible();
    const backHref = await backButton.getAttribute('href');
    expect(backHref).toContain('method=DELETE');
    expect(backHref).toContain('sort=endpoints-desc');
    expect(backHref).toContain('page=2');

    await page.getByTestId('back-to-catalog').click();

    await expect(page).toHaveURL(/method=DELETE/);
    await expect(page).toHaveURL(/sort=endpoints-desc/);
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('result-count')).toHaveText(/11 APIs/);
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

  test('keeps the endpoint table readable on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/apis/scheduler');

    await expect(page.getByTestId('endpoint-row')).toHaveCount(8);
    // Each cell repeats its column name for the stacked layout on narrow screens.
    await expect(
      page.getByTestId('endpoint-row').first().locator('td[data-label="Method"]'),
    ).toHaveCount(1);
    await expect(
      page.getByTestId('endpoint-row').first().locator('td[data-label="Path"]'),
    ).toHaveCount(1);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
