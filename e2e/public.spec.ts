import { expect, test } from '@playwright/test';

test('signed-out visitors are redirected from checkout to login', async ({ page }) => {
  await page.goto('/app/pos');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible();
});

test('access requests require a name, email and company', async ({ page }) => {
  await page.goto('/request-access');
  await page.locator('button[type=submit]').click();
  for (const field of ['displayName', 'email', 'companyName']) {
    await expect(page.locator(`[formcontrolname="${field}"]`)).toHaveAttribute('aria-invalid', 'true');
  }
  await expect(page.getByRole('heading', { name: 'Solicitar acceso' })).toBeVisible();
});
