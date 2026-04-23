/**
 * UI 自动化 — Fargo CRM 登录关键字（封装自 `e2e/keywords/crm-home-page-login`）
 *
 * 用例中直接调用 {@link crmUiLogin}、{@link expectCrmUiLoggedInShell} 即可；需细粒度控制时用 {@link crmHomePageLogin} 或 re-export 的类型/环境说明见底层文件。
 */
import { expect, type Page } from '@playwright/test'

import {
  crmHomePageLogin,
  CRM_LOGIN_URL,
  type CrmHomePageLoginOptions,
  type CrmLoginPageLanguage,
} from '../../keywords/crm-home-page-login'

export { CRM_LOGIN_URL, crmHomePageLogin, type CrmHomePageLoginOptions, type CrmLoginPageLanguage } from '../../keywords/crm-home-page-login'
export { crmSetLoginPageLanguage, crmSwitchLoginPageLanguageToChinese } from '../../keywords/crm-home-page-login'

/** 与 fargo-crm-login.spec 一致；可被 `FARGO_LOGIN_USER` / `FARGO_LOGIN_PASS` 覆盖 */
export const DEFAULT_CRM_UI_USER = 'webxinjiaru'
export const DEFAULT_CRM_UI_PASS = 'abc123456'

/** 透传底层选项；`user` / `pass` / `loginUrl` 未传时读环境变量与默认常量 */
export type CrmUiLoginOptions = Partial<CrmHomePageLoginOptions> & {
  user?: string
  pass?: string
  loginUrl?: string
}

/**
 * 按环境变量与默认账号解析为完整 `CrmHomePageLoginOptions`（给 {@link crmHomePageLogin} 等使用）。
 */
export function resolveCrmUiLoginOptions(overrides: CrmUiLoginOptions = {}): CrmHomePageLoginOptions {
  const { user, pass, loginUrl, ...rest } = overrides
  return {
    user: user ?? (process.env.FARGO_LOGIN_USER?.trim() || DEFAULT_CRM_UI_USER),
    pass: pass ?? (process.env.FARGO_LOGIN_PASS?.trim() || DEFAULT_CRM_UI_PASS),
    loginUrl: loginUrl ?? (process.env.FARGO_LOGIN_URL?.trim() || CRM_LOGIN_URL),
    ...rest,
  }
}

/**
 * 登录进 Fargo CRM 主流程（SSO/验证码/身份验证等由底层处理）。
 * 例：`await crmUiLogin(page, { loginLanguage: 'zh' })`
 */
export async function crmUiLogin(page: Page, options: CrmUiLoginOptions = {}): Promise<void> {
  await crmHomePageLogin(page, resolveCrmUiLoginOptions(options))
}

/**
 * 断言已进入主界面：侧栏可见（与现 UI 用例一致）。
 */
export async function expectCrmUiLoggedInShell(page: Page): Promise<void> {
  await expect(page.locator('aside, [class*="sidebar"]').first()).toBeVisible({ timeout: 60_000 })
}
