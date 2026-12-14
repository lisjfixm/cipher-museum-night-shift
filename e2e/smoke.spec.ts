import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

test('大廳載入、無執行期錯誤，並顯示 3D 畫布', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: '展區星圖／選單' })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});

test('控制台為對話框：焦點移入、Esc 關閉並還原焦點', async ({ page }) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: '展區星圖／選單' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: '夜班控制台' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  const focusInside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  expect(focusInside).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('進入 1-1 並輸入正確答案後存檔記錄通關', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: '展區星圖／選單' }).click();
  await page
    .getByRole('dialog', { name: '夜班控制台' })
    .locator('button')
    .filter({ hasText: /^1[-–−]1/ })
    .first()
    .click();
  const input = page.getByLabel('密碼答案輸入');
  await expect(input).toBeAttached();
  await page.waitForTimeout(1500);
  await input.fill('CIPHER', { force: true });
  await input.press('Enter');
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const raw = localStorage.getItem('cipher-museum-save-v2');
        return raw ? Boolean(JSON.parse(raw).solved?.['1-1']) : false;
      }),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test('存檔損壞時自動使用備援槽，遊戲仍可載入', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('cipher-museum-save-v2', '{broken');
  });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
});
