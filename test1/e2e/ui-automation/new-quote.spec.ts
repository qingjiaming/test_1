import { expect, test } from '@playwright/test'

import { crmUiLogin, expectCrmUiLoggedInShell } from './keywords/crm-ui-login'
import { crmUiFillFcnNewQuoteDefaults } from './keywords/crm-ui-new-quote-fcn'
import { crmUiOpenNewQuote } from './keywords/crm-ui-navigation'

/**
 * 侧栏：交易 → 结构化产品 → 新建询价；直链 `/flow/structure-products/new-quote`。
 * 覆盖 path：`FARGO_NEW_QUOTE_HREF`（path 或完整 http URL）。
 */
test.describe('UI 自动化 · 新建询价', () => {
  test.describe.configure({ timeout: 300_000 })

  test('登录后进入新建询价页', async ({ page }) => {
    await crmUiLogin(page, { loginLanguage: 'zh' })
    await expectCrmUiLoggedInShell(page)
    await crmUiOpenNewQuote(page, { stayMs: 1_000 })
    await expect(page).toHaveURL(/structure-products\/new-quote/)
    await expect(page.getByText(/公共询价|FCN/).first()).toBeVisible({ timeout: 30_000 })
    await crmUiFillFcnNewQuoteDefaults(page)
  })
})
