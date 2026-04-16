import { expect, type Locator, type Page } from '@playwright/test'

/** Fargo CRM 登录页（外部） */
export const CRM_LOGIN_URL = 'https://t-fargo-crm.easyview.xyz/login'

/** 与后端约定一致：图形验证码 + 身份验证短信码默认均为 9999 */
const DEFAULT_TEST_VERIFY_CODE = '9999'

/**
 * CRM首页登录
 *
 * 从登录页打开、密码登录、验证码（若有）、到身份验证（若有），并断言已进入业务页（欢迎/身份验证标题消失）。
 *
 * 环境变量（与原先 spec 一致）：
 * - FARGO_CAPTCHA_CODE、FARGO_VERIFY_CODE、FARGO_SMS_WAIT_MS
 */
export type CrmHomePageLoginCredentials = {
  user: string
  pass: string
}

async function fillCaptchaCodeIfPresent(scope: Locator, page: Page) {
  const code = process.env.FARGO_CAPTCHA_CODE?.trim() || DEFAULT_TEST_VERIFY_CODE
  const inScope = scope
    .getByRole('textbox', { name: /验证码|校验码|captcha|verification(\s*code)?/i })
    .or(scope.locator('input[placeholder*="验证码"]'))
    .or(scope.locator('input[placeholder*="校验"]'))
    .or(scope.locator('input[placeholder*="Captcha" i]'))
    .or(scope.locator('input[placeholder*="verification" i]'))
    .or(scope.locator('input[name*="captcha" i]'))
    .first()

  const fallback = page
    .getByRole('textbox', { name: /验证码|校验码|captcha|verification(\s*code)?/i })
    .or(page.locator('input[placeholder*="验证码"]'))
    .first()

  for (const loc of [inScope, fallback]) {
    try {
      await loc.waitFor({ state: 'visible', timeout: 2500 })
      await loc.fill(code)
      return
    } catch {
      /* try next or no captcha */
    }
  }
}

async function clickLoginSubmit(page: Page) {
  const attempts: Array<{ label: string; locator: () => ReturnType<Page['locator']> }> = [
    { label: 'role=button Log in (EN)', locator: () => page.getByRole('button', { name: /Log\s*in/i }) },
    { label: 'role=button 登录 (ZH)', locator: () => page.getByRole('button', { name: /登\s*录/ }) },
    {
      label: 'el-button primary',
      locator: () => page.locator('.el-button--primary').filter({ hasText: /登录|Log\s*in/i }),
    },
    {
      label: 'button 主提交',
      locator: () => page.locator('button').filter({ hasText: /^[\s]*(登录|Log\s*in)[\s]*$/i }),
    },
    { label: '[type=submit]', locator: () => page.locator('button[type="submit"], input[type="submit"]') },
  ]

  let lastErr: unknown
  for (const { locator } of attempts) {
    const loc = locator().first()
    try {
      await loc.waitFor({ state: 'visible', timeout: 8000 })
      await expect(loc).toBeEnabled({ timeout: 5000 })
      await loc.click({ timeout: 10_000 })
      return
    } catch (e) {
      lastErr = e
      continue
    }
  }

  try {
    await page.locator('input[type="password"]').first().press('Enter')
    return
  } catch {
    /* fall through */
  }

  throw new Error(`无法点击登录按钮（中/英 UI 已尝试）。最后错误：${String(lastErr)}`)
}

async function completeIdentityVerificationIfPresent(page: Page) {
  const idvHeading = page.getByRole('heading', {
    name: /Identity verification|身份验证/i,
  })
  try {
    await idvHeading.waitFor({ state: 'visible', timeout: 30_000 })
  } catch {
    return
  }

  const code = process.env.FARGO_VERIFY_CODE?.trim() || DEFAULT_TEST_VERIFY_CODE
  const smsWaitMs = Math.min(Math.max(Number(process.env.FARGO_SMS_WAIT_MS) || 2000, 0), 90_000)

  await page.getByRole('checkbox', { name: /Trust the device|信任/i }).check({ timeout: 4000 }).catch(() => {})

  await page.getByRole('button', { name: /Send Code|发送验证码|获取验证码/i }).click({ timeout: 8000 }).catch(() => {})
  if (smsWaitMs > 0) await page.waitForTimeout(smsWaitMs)

  const vcode = page
    .getByRole('textbox', { name: /Verification Code|验证码|验证碼/i })
    .or(page.locator('input[placeholder*="Verification" i]'))
    .first()
  await vcode.waitFor({ state: 'visible', timeout: 15_000 })
  await vcode.fill(code)
  await page.waitForTimeout(400)

  const verificationSection = page
    .locator('div')
    .filter({ has: page.getByRole('textbox', { name: /Verification Code|验证码/i }) })
    .first()
  const submitInSection = verificationSection.getByRole('button', { name: /Log\s*in|登录/i })
  if ((await submitInSection.count()) > 0) {
    await submitInSection.click({ timeout: 15_000 })
  } else {
    await page.getByRole('button', { name: /Log\s*in|登录/i }).last().click({ timeout: 15_000 })
  }

  await idvHeading.waitFor({ state: 'hidden', timeout: 45_000 }).catch(() => {})
  if (await idvHeading.isVisible().catch(() => false)) {
    const tip = await page.locator('.el-message, .ant-message, [role="alert"]').first().innerText().catch(() => '')
    throw new Error(
      `身份验证未完成（仍显示 Identity verification）。请调大 FARGO_SMS_WAIT_MS、检查网络/接口；测试环境默认可填 ${code}（与后端约定一致）。${tip ? ` 页面提示：${tip}` : ''}`,
    )
  }
}

export type CrmHomePageLoginOptions = CrmHomePageLoginCredentials & {
  /** 默认 {@link CRM_LOGIN_URL} */
  loginUrl?: string
}

/**
 * **CRM首页登录** — 封装 Fargo CRM 从登录页到进入系统的完整流程（含可选身份验证与成功断言）。
 */
export async function crmHomePageLogin(page: Page, options: CrmHomePageLoginOptions): Promise<void> {
  const { user, pass, loginUrl = CRM_LOGIN_URL } = options

  await page.goto(loginUrl, { waitUntil: 'load', timeout: 60_000 })

  const pwdTab = page
    .getByRole('tab', { name: /密码登录|Password\s*login/i })
    .or(page.getByText('密码登录', { exact: true }))
    .or(page.getByText('Password login', { exact: true }))
  if ((await pwdTab.count()) > 0) {
    await pwdTab.first().click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(200)
  }

  const passwordPanel = page.getByRole('tabpanel', {
    name: /Password login|密码登录/i,
  })

  const userBox = passwordPanel
    .getByRole('textbox', { name: /Login Email|登录邮箱/i })
    .or(page.getByRole('textbox', { name: /Login Email|登录邮箱/i }))
    .first()
  await userBox.waitFor({ state: 'visible', timeout: 30_000 })
  await userBox.fill(user)

  const pwd = passwordPanel
    .getByRole('textbox', { name: /^Password$|^密码$/ })
    .or(page.getByRole('textbox', { name: 'Password' }))
    .or(page.getByRole('textbox', { name: '密码' }))
    .or(page.locator('input[type="password"]'))
    .first()
  await pwd.fill(pass)

  await fillCaptchaCodeIfPresent(passwordPanel, page)
  await clickLoginSubmit(page)
  await page.waitForLoadState('domcontentloaded')

  await completeIdentityVerificationIfPresent(page)

  await page.waitForTimeout(1500)
  const err = page.locator('.el-message--error, .ant-message-error, [class*="error"]').first()
  if (await err.isVisible().catch(() => false)) {
    const text = (await err.innerText().catch(() => '')) || '未知错误'
    throw new Error(`登录流程失败，页面提示：${text}`)
  }

  await expect(page.getByRole('heading', { name: /Identity verification|身份验证/i })).not.toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByRole('heading', { name: /Welcome to yihu tech/i })).not.toBeVisible({
    timeout: 20_000,
  })
}
