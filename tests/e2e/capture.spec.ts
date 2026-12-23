import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chi-tieu');
  await page.getByRole('button', { name: /Quét ảnh & dán chữ/ }).click();
});
test('review before saving, duplicate warning and OTP guard', async ({ page }) => {
  await page.getByRole('button', { name: 'Văn bản', exact: true }).click();
  const box = page.getByLabel('Thông báo ngân hàng');
  const parse = page.getByRole('button', { name: 'Nhận diện văn bản' });
  await box.fill('OTP 234567');
  await parse.click();
  await expect(box).toHaveValue('');
  await expect(page.locator('.capture-panel [role=alert]')).toContainText('bảo mật');
  for (let i = 0; i < 2; i++) {
    await box.fill('TK 1234 -85,000 VND SD 12,500,000 VND HIGHLANDS');
    await parse.click();
    await expect(page.getByLabel('Số tiền VND')).toHaveValue('85.000');
    await expect(page.getByLabel('Phân loại')).toHaveValue('food');
    const save = page.getByRole('button', { name: 'Lưu giao dịch' });
    if (i) {
      await expect(save).toBeDisabled();
      break;
    }
    const amount = page.getByLabel('Số tiền VND');
    await amount.focus();
    await expect(amount).toHaveValue('85000');
    await amount.fill('85.000');
    await amount.blur();
    await expect(amount).toHaveValue('85.000');
    await expect(page.locator('.stats')).not.toContainText('85.000');
    await save.click();
    await expect(page.locator('.stats')).toContainText('85.000');
    await page.reload();
    await page.getByRole('button', { name: /Quét ảnh & dán chữ/ }).click();
    await page.getByRole('button', { name: 'Văn bản', exact: true }).click();
  }
});
test('OCR reads a local receipt without sending image data', async ({ page }) => {
  test.setTimeout(85000);
  const posts: string[] = [];
  page.on('request', (r) => {
    if (
      r.method() === 'POST' ||
      (!r.url().startsWith(page.url().split('/chi-tieu')[0]) &&
        !r.url().startsWith('blob:') &&
        !r.url().startsWith('data:'))
    )
      posts.push(r.method());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 160));
  });
  const image = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 950;
    c.height = 380;
    const x = c.getContext('2d')!;
    x.fillStyle = 'white';
    x.fillRect(0, 0, 950, 380);
    x.fillStyle = 'black';
    x.font = 'bold 48px sans-serif';
    x.fillText('HIGHLANDS COFFEE', 60, 80);
    x.fillText('TOTAL 85.000 VND', 60, 260);
    return c.toDataURL().split(',')[1];
  });
  await page
    .locator('input[multiple]')
    .setInputFiles({
      name: 'invoice.png',
      mimeType: 'image/png',
      buffer: Buffer.from(image, 'base64'),
    });
  await expect(page.getByLabel('Số tiền VND')).toHaveValue('85.000', { timeout: 65000 });
  expect(posts).toEqual([]);
  expect(
    await page.locator('.capture-panel').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});
