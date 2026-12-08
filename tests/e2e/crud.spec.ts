import { expect, test } from '@playwright/test';

/**
 * Full CRUD round-trip through the UI, calling the real REST API. Edit and Delete
 * live on the detail page now, so the flow is: catalog card → detail → edit/delete.
 * `describe.serial` keeps the order; `afterAll` removes the record if an assertion
 * fails halfway through, so the seeded catalog stays clean.
 */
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
    // React hydrates after the HTML is already on screen, so a click that arrives too
    // early falls through to a native form round-trip instead of the submit handler.
    // Retrying the interaction (Playwright's documented remedy for a page that becomes
    // interactive asynchronously) keeps this test about validation, not about timing.
    await expect(async () => {
      await page.goto('/apis/new');
      await page.getByTestId('submit-api').click();
      await expect(page.getByTestId('form-error')).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 20_000 });

    await expect(page.getByText('Name must be at least 2 characters.')).toBeVisible();
    await expect(page).toHaveURL(/\/apis\/new$/);

    // The REST contract is stated where it is true: this form really does POST here.
    await expect(page.getByTestId('request-hint')).toHaveText('Creating sends POST /api/apis');

    // Errors are live: the message disappears on the keystroke that fixes the field,
    // not only after another "Save changes" click.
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

    // The editor names the call it is about to make.
    await expect(page.getByTestId('request-hint')).toHaveText(
      `Saving sends PATCH /api/apis/${apiId}`,
    );

    await page.getByTestId('name-input').fill(editedName);
    await page.getByLabel('Remove endpoint 2').click();
    await page.getByTestId('endpoint-path-0').fill('/things/{thingId}');
    await page.getByTestId('submit-api').click();

    await expect(page.getByTestId('api-title')).toHaveText(editedName);
    // The return target survives the edit round-trip.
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
    // The confirmation names the exact call too.
    await expect(page.getByTestId('delete-request')).toHaveText(`DELETE /api/apis/${apiId}`);
    await page.getByTestId('confirm-delete').click();

    await expect(page).toHaveURL(/q=Playwright/);
    await expect(page.getByTestId('notice-banner')).toBeVisible();
    // The flag is a one-shot event, not page state: it is stripped from the URL as
    // soon as the message is shown, so a bookmark or a refresh cannot replay it.
    await expect(page).not.toHaveURL(/notice=deleted/);
    await expect(page.getByTestId('api-card')).toHaveCount(0);
    await expect(page.getByTestId('empty-state')).toBeVisible();

    // The deletion is persisted, not just a client-side removal.
    const response = await page.request.get(`/api/apis/${apiId}`);
    expect(response.status()).toBe(404);

    apiId = null;
  });
});

/**
 * Post-mutation feedback (`/?notice=deleted`) is a one-shot event: shown once, then
 * removed from the URL, dismissible, and never replayed by a reload.
 */
test.describe('post-mutation notice', () => {
  test('is dismissible and never survives a reload', async ({ page }) => {
    await page.goto('/?notice=deleted');

    const banner = page.getByTestId('notice-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('API deleted');

    // The flag is a one-shot event: it leaves the URL as soon as the message is on
    // screen, so a bookmark or a shared link cannot replay it later.
    await expect(page).not.toHaveURL(/notice=deleted/);

    await page.getByTestId('dismiss-notice').click();
    await expect(page.getByTestId('notice-banner')).toHaveCount(0);

    // Asking for the flag again shows it once; reloading after that shows nothing,
    // because the request is for a URL that no longer carries it.
    await page.goto('/?notice=deleted');
    await expect(page.getByTestId('notice-banner')).toBeVisible();
    await expect(page).not.toHaveURL(/notice=deleted/);

    await page.reload();
    expect(await page.getByTestId('notice-banner').count()).toBe(0);
  });
});
