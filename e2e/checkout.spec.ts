import { expect, test, type Page } from '@playwright/test';

const {
  ACCS_TEST_BACKEND_URL: backendURL,
  ACCS_TEST_EMAIL: email,
  ACCS_TEST_PASSWORD: password,
  ACCS_TEST_SKU: sku,
  ACCS_TEST_PAYMENT: payment,
} = process.env;

function displayedAmount(text: string) {
  // Checkout can omit the currency symbol when the role lacks catalog access.
  const amount = text.match(/-?\d[\d,]*\.\d{2}/)?.[0];
  return amount === undefined ? NaN : Number(amount.replaceAll(',', ''));
}

async function searchForProduct(page: Page, sku: string) {
  const searchResponse = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/sales/checkout/products' && url.searchParams.get('search') === sku;
  });
  await page.getByLabel('SKU o nombre del producto').fill(sku);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  expect((await searchResponse).ok()).toBe(true);
  return page.locator('article').filter({
    has: page.getByRole('button', { name: `Agregar ${sku}`, exact: true }),
  });
}

test('staff can record a sale, reload its receipt and see updated stock', async ({ page }) => {
  test.skip(!backendURL, 'Requires a disposable local backend.');
  if (!email || !password || !sku || !payment) {
    throw new Error('Set ACCS_TEST_EMAIL, ACCS_TEST_PASSWORD, ACCS_TEST_SKU and ACCS_TEST_PAYMENT.');
  }

  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/app(?:\/|$)/);
  await page.goto('/app/pos');

  const product = await searchForProduct(page, sku);
  const stockLabel = product.getByText(/^\d+ disponibles$/);
  const initialStock = Number((await stockLabel.innerText()).split(' ')[0]);
  expect(initialStock).toBeGreaterThanOrEqual(2);
  await product.getByRole('button', { name: `Agregar ${sku}`, exact: true }).click();
  await page.locator('select[name=paymentMethod]').selectOption({ label: payment });
  const quantity = page.getByRole('spinbutton', { name: `Cantidad para ${sku}`, exact: true });
  const complete = page.getByRole('button', { name: 'Completar venta' });
  await quantity.fill(String(initialStock + 1));
  await complete.click();
  await expect(page.getByText(/La cantidad supera las piezas disponibles/)).toBeVisible();
  await expect(stockLabel).toHaveText(`${initialStock} disponibles`);

  await quantity.fill('1');
  const total = displayedAmount(await page.locator('.cart .grand dd').innerText());
  expect(Number.isFinite(total)).toBe(true);
  await complete.click();
  await expect(page.getByRole('heading', { name: 'Venta registrada' })).toBeVisible();
  const folio = (await page.getByText(/^Folio V-/).innerText()).split(' · ')[0];

  await page.getByRole('link', { name: 'Abrir comprobante' }).click();
  await expect(page).toHaveURL(/\/app\/pos\/sales\/[^/]+$/);
  await page.reload();
  await expect(page.getByText(folio, { exact: true })).toBeVisible();
  await expect(page.getByText(payment, { exact: true })).toBeVisible();
  const receipt = page.locator('.receipt');
  const saleLine = receipt.getByRole('row').filter({ has: page.getByText(sku, { exact: true }) });
  await expect(saleLine.getByRole('cell').nth(1)).toHaveText('1');
  expect(displayedAmount(await receipt.locator('.grand dd').innerText())).toBe(total);

  await page.goto('/app/pos');
  const refreshedProduct = await searchForProduct(page, sku);
  await expect(refreshedProduct.getByText(`${initialStock - 1} disponibles`, { exact: true })).toBeVisible();
});
