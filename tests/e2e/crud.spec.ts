import { expect, test } from '@playwright/test';

test.describe.serial('create → edit → delete an API', () => {
  const uniqueName = `Playwright API ${Date.now()}`;
  const editedName = `${uniqueName} edited`;
  const catalogQuery = `/?q=${encodeURIComponent(uniqueName)}`;
  const from = encodeURIComponent('/?q=Playwright');
  let apiId: string | null = null;

  test.afterAll(async ({ request }) => {
    if (apiId) await request.delete(`/api/apis/${apiId}`);
  });

  test('blocks submission until the shared schema is satisfied', async ({ page }) => {
    await expect(async () => {
      await page.goto('/apis/new');
      await page.getByTestId('submit-api').click();
      await expect(page.getByTestId('form-error')).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 20_000 });

    await expect(page.getByTestId('category-input')).not.toHaveAttribute('list');
    await expect(page.getByText('Name must be at least 2 characters.')).toBeVisible();
    const pathInput = page.getByTestId('endpoint-path-0');
    const pathError = page.getByText('Path is required.');
    const summaryInput = page.getByTestId('endpoint-summary-0');
    const summaryError = page.getByText('Summary is required.');
    const descriptionInput = page.getByTestId('description-input');
    const descriptionError = page.getByText('Description must be at least 10 characters.');
    await expect(pathError).toBeVisible();
    await expect(summaryError).toBeVisible();
    await expect(descriptionError).toBeVisible();

    const [
      pathBox,
      pathErrorBox,
      summaryBox,
      summaryErrorBox,
      descriptionBox,
      descriptionErrorBox,
    ] = await Promise.all([
      pathInput.boundingBox(),
      pathError.boundingBox(),
      summaryInput.boundingBox(),
      summaryError.boundingBox(),
      descriptionInput.boundingBox(),
      descriptionError.boundingBox(),
    ]);
    expect(pathBox).not.toBeNull();
    expect(pathErrorBox).not.toBeNull();
    expect(summaryBox).not.toBeNull();
    expect(summaryErrorBox).not.toBeNull();
    expect(descriptionBox).not.toBeNull();
    expect(descriptionErrorBox).not.toBeNull();
    expect(pathErrorBox!.x).toBeCloseTo(pathBox!.x);
    expect(pathErrorBox!.y).toBeGreaterThan(pathBox!.y + pathBox!.height);
    expect(summaryErrorBox!.x).toBeCloseTo(summaryBox!.x);
    expect(summaryErrorBox!.y).toBeGreaterThan(summaryBox!.y + summaryBox!.height);
    expect(descriptionErrorBox!.x).toBeCloseTo(descriptionBox!.x);
    expect(descriptionErrorBox!.y).toBeGreaterThan(descriptionBox!.y + descriptionBox!.height);

    await expect(page).toHaveURL(/\/apis\/new$/);

    await expect(page.getByTestId('request-hint')).toHaveCount(0);

    await page.getByTestId('name-input').fill('X');
    await expect(page.getByText('Name must be at least 2 characters.')).toBeVisible();

    await page.getByTestId('name-input').fill('Payments');
    await expect(page.getByText('Name must be at least 2 characters.')).toHaveCount(0);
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
    const summaryBox = await page.getByTestId('endpoint-summary-1').boundingBox();
    const removeButton = page.getByLabel('Remove endpoint 2');
    const removeBox = await removeButton.boundingBox();
    expect(summaryBox).not.toBeNull();
    expect(removeBox).not.toBeNull();
    expect(removeBox!.width).toBeGreaterThanOrEqual(40);
    expect(removeBox!.x).toBeGreaterThanOrEqual(summaryBox!.x + summaryBox!.width - 1);
    expect(removeBox!.y).toBeCloseTo(summaryBox!.y);

    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('api-title')).toHaveText(uniqueName);
    await expect(page.getByTestId('endpoint-row')).toHaveCount(2);

    apiId = new URL(page.url()).pathname.split('/').filter(Boolean).pop() ?? null;
    expect(apiId).toBeTruthy();
  });

  test('appears as a card and opens from the card', async ({ page }) => {
    await page.goto(catalogQuery);

    const card = page.getByTestId('api-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(uniqueName);
    await expect(card).toContainText('QA');
    await expect(card).toContainText('2 endpoints');

    await card.click();

    await expect(page.getByTestId('api-title')).toHaveText(uniqueName);
    expect(page.url()).toContain('/apis/');
    expect(page.url()).toContain('from=');
  });

  test('edits from the detail page and persists the change', async ({ page }) => {
    await page.goto(`/apis/${apiId}?from=${from}`);
    await page.getByTestId('edit-api').click();

    await expect(page).toHaveURL(new RegExp(`${apiId}/edit`));

    await expect(page.getByTestId('request-hint')).toHaveCount(0);

    await page.getByTestId('name-input').fill(editedName);
    await page.getByLabel('Remove endpoint 2').click();
    await page.getByTestId('endpoint-path-0').fill('/things/{thingId}');
    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('api-title')).toHaveText(editedName);
    expect(page.url()).toContain(`from=${from}`);

    await page.reload();
    await expect(page.getByTestId('api-title')).toHaveText(editedName);
    await expect(page.getByTestId('endpoint-row')).toHaveCount(1);
    await expect(page.getByText('/things/{thingId}')).toBeVisible();
  });

  test('deletes from the detail page and returns to the filtered catalog', async ({ page }) => {
    await page.goto(`/apis/${apiId}?from=${from}`);

    await page.getByTestId('delete-api').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(editedName);
    await expect(page.getByRole('dialog')).not.toContainText('db:restore');
    await expect(page.getByRole('dialog')).not.toContainText('DELETE /api/apis');
    await page.getByTestId('confirm-delete').click();

    await expect(page).toHaveURL(/q=Playwright/);
    await expect(page.getByTestId('notice-banner')).toBeVisible();
    await expect(page).not.toHaveURL(/notice=deleted/);
    await expect(page.getByTestId('api-card')).toHaveCount(0);
    await expect(page.getByTestId('empty-state')).toBeVisible();

    const response = await page.request.get(`/api/apis/${apiId}`);
    expect(response.status()).toBe(404);

    apiId = null;
  });
});

test('keeps the endpoint delete button beside the summary input on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/apis/new');

  const summaryBox = await page.getByTestId('endpoint-summary-0').boundingBox();
  const removeBox = await page.getByLabel('Remove endpoint 1').boundingBox();
  expect(summaryBox).not.toBeNull();
  expect(removeBox).not.toBeNull();
  expect(removeBox!.width).toBeGreaterThanOrEqual(40);
  expect(removeBox!.x).toBeGreaterThanOrEqual(summaryBox!.x + summaryBox!.width - 1);
  expect(removeBox!.y).toBeCloseTo(summaryBox!.y);
});

test.describe('post-mutation notice', () => {
  test('is dismissible and never survives a reload', async ({ page }) => {
    await page.goto('/?notice=deleted');

    const banner = page.getByTestId('notice-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('API deleted');

    await expect(page).not.toHaveURL(/notice=deleted/);

    await page.getByTestId('dismiss-notice').click();
    await expect(page.getByTestId('notice-banner')).toHaveCount(0);

    await page.goto('/?notice=deleted');
    await expect(page.getByTestId('notice-banner')).toBeVisible();
    await expect(page).not.toHaveURL(/notice=deleted/);

    await page.reload();
    expect(await page.getByTestId('notice-banner').count()).toBe(0);
  });
});
