import { test, expect } from '@playwright/test'

// See here how to get started:
// https://playwright.dev/docs/intro
test('visits the app root url', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('数据汇总')
  await expect(page.getByTestId('reminder-amount').first()).toHaveText('¥2,259')
})
