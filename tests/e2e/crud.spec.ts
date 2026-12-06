import { expect, test } from '@playwright/test';

/**
 * Full CRUD round-trip through the UI, calling the real REST API.
 * `describe.serial` keeps the order; `afterAll` removes the record if an
 * assertion fails halfway through, so the seeded catalog stays clean.
 */
test.describe.serial('create → edit → delete an API', () => {
  const uniqueName = `Playwright API ${Date.now()}`;
  const editedName = `${uniqueName} edited`;
  let apiId: string | null = null;

  test.afterAll(async ({ request }) => {
    if (apiId) await request.delete(`/api/apis/${apiId}`);
  });

  test('blocks submission until the shared schema is satisfied', async ({ page }) => {
    await page.goto('/apis/new');
    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('form-error')).toBeVisible();
    await expect(page.getByText('Name must be at least 2 characters.')).toBeVisible();
    await expect(page).toHaveURL(/\/apis\/new$/);
  });

  test('creates an API with two endpoints', async ({ page }) => {
    await page.goto('/apis/new');

    await page.getByTestId('name-input').fill(uniqueName);
    await page.getByTestId('category-input').fill('QA');
    await page
      .getByTestId('description-input')
      .fill('An API created by the Playwright end-to-end suite.');

    await page.getByTestId('endpoint-path-0').fill('/things');
    await page.getByTestId('endpoint-summary-0').fill('List things');

    await page.getByTestId('add-endpoint').click();
    await page.getByTestId('endpoint-method-1').selectOption('POST');
    await page.getByTestId('endpoint-path-1').fill('/things');
    await page.getByTestId('endpoint-summary-1').fill('Create a thing');

    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('api-title')).toHaveText(uniqueName);
    await expect(page.getByTestId('endpoint-row')).toHaveCount(2);

    apiId = new URL(page.url()).pathname.split('/').filter(Boolean).pop() ?? null;
    expect(apiId).toBeTruthy();
  });

  test('appears as a card in the catalog', async ({ page }) => {
    await page.goto('/?q=Playwright');

    await expect(page.getByTestId('api-card')).toHaveCount(1);
    await expect(page.getByTestId('api-card')).toContainText(uniqueName);
    await expect(page.getByTestId('api-card')).toContainText('QA');
    await expect(page.getByTestId('api-card')).toContainText('2 endpoints');
  });

  test('edits from the card', async ({ page }) => {
    await page.goto('/?q=Playwright');
    await page.getByTestId('card-edit').click();

    await page.getByTestId('name-input').fill(editedName);
    await page.getByLabel('Remove endpoint 2').click();
    await page.getByTestId('endpoint-path-0').fill('/things/{thingId}');
    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('api-title')).toHaveText(editedName);
    await expect(page.getByTestId('endpoint-row')).toHaveCount(1);
    await expect(page.getByText('/things/{thingId}')).toBeVisible();
  });

  test('deletes from the card and stays on the filtered catalog', async ({ page }) => {
    await page.goto('/?q=Playwright');

    await page.getByTestId('delete-api').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(editedName);
    await page.getByTestId('confirm-delete').click();

    await expect(page).toHaveURL(/q=Playwright/);
    await expect(page).toHaveURL(/notice=deleted/);
    await expect(page.getByTestId('notice-banner')).toBeVisible();
    await expect(page.getByTestId('api-card')).toHaveCount(0);
    await expect(page.getByTestId('empty-state')).toBeVisible();

    apiId = null;
  });
});
