import { test } from '@playwright/test'

import { crmUiLogin, expectCrmUiLoggedInShell } from './keywords/crm-ui-login'
import { crmUiOpenAssets } from './keywords/crm-ui-navigation'

test.describe('UI 自动化 · 登录', () => {
  test.describe.configure({ timeout: 240_000 })

  test('Fargo CRM 登录后进入主界面并打开资产', async ({ page }) => {
    await crmUiLogin(page, { loginLanguage: 'zh' })
    await expectCrmUiLoggedInShell(page)
    await crmUiOpenAssets(page, { stayMs: 10_000 })
  })
})
