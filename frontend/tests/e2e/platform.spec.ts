import { test, expect } from '@playwright/test';

test.describe('Lin and S Corporation End-to-End Platform', () => {
  test('public website loads cleanly without horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /Innovative Digital Solutions/i,
      })
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('navigates from service selection to checkout and admin login', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Purchase Service/i }).first().click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByText(/Complete Order & Initiate Payment/i)).toBeVisible();

    await page.goto('/admin/login');
    await expect(page.getByText(/Corporate CRM Administration/i)).toBeVisible();
  });
});
