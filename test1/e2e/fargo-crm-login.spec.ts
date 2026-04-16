import { expect, test } from '@playwright/test'

import { crmAccountPageConfigureEachExportType } from './keywords/crm-account-export'
import { crmHomePageLogin, CRM_LOGIN_URL } from './keywords/crm-home-page-login'

/** 未设置 FARGO_LOGIN_USER / FARGO_LOGIN_PASS 时使用 */
const DEFAULT_LOGIN_USER = '2635432083@qq.com'
const DEFAULT_LOGIN_PASS = 'abc123456'

/**
 * 外部站点：https://t-fargo-crm.easyview.xyz/login
 *
 * 默认账号、密码见本文件常量；覆盖方式：
 *   Windows PowerShell:
 *     $env:FARGO_LOGIN_USER="其它账号"
 *     $env:FARGO_LOGIN_PASS="其它密码"
 *     npm run test:e2e:fargo
 *     （或：npm run test:e2e -- e2e/fargo-crm-login.spec.ts --project=google-chrome）
 *     务必加 --project=google-chrome，否则会按配置在 chromium/firefox/webkit 各跑一遍、弹出多个浏览器。
 *
 * 若出现验证码输入框，将填入默认码（见关键字内 DEFAULT_TEST_VERIFY_CODE）；可用 FARGO_CAPTCHA_CODE 覆盖；无输入框则跳过。
 * 首次登录可能出现 Identity verification（路径可能仍为 /login）。短信码默认同上，可用 FARGO_VERIFY_CODE 覆盖；Send Code 后可设 FARGO_SMS_WAIT_MS（毫秒）等待接口返回。
 *
 * 测试/联调约定：后端固定接受验证码与短信码为 9999（与关键字内常量一致）。
 *
 * 「账户导出」用例：进入 Account 后依次打开 Export，对三种类型分别选报表类型并 **选定时间范围**
 * （时间段默认今年开始～今天，见 `crmDefaultExportDateRange`；单日默认今天，见 `crmDefaultSingleExportDate`）；可传 `rangeStart` / `rangeEnd` / `reportDate` 覆盖。
 */

test.describe('Fargo CRM 登录（外部）', () => {
  test.describe.configure({ timeout: 240_000 })

  test('CRM首页登录', async ({ page }) => {
    const user = process.env.FARGO_LOGIN_USER?.trim() || DEFAULT_LOGIN_USER
    const pass = process.env.FARGO_LOGIN_PASS?.trim() || DEFAULT_LOGIN_PASS

    const loginUrl = process.env.FARGO_LOGIN_URL?.trim() || CRM_LOGIN_URL
    await crmHomePageLogin(page, { user, pass, loginUrl })
    await expect(page.locator('aside, [class*="sidebar"]').first()).toBeVisible({ timeout: 60_000 })
  })

  test('CRM首页登录后账户导出三种类型各配置', async ({ page }) => {
    const user = process.env.FARGO_LOGIN_USER?.trim() || DEFAULT_LOGIN_USER
    const pass = process.env.FARGO_LOGIN_PASS?.trim() || DEFAULT_LOGIN_PASS
    const loginUrl = process.env.FARGO_LOGIN_URL?.trim() || CRM_LOGIN_URL

    await crmHomePageLogin(page, { user, pass, loginUrl })
    await crmAccountPageConfigureEachExportType(page)
    await expect(page).toHaveURL(/\/account/i)
  })
})
