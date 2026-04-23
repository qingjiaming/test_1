/**
 * UI 自动化 — Fargo CRM 登录后主界面侧栏导航（如「资产」、「新建询价」）。
 */
import type { Page } from '@playwright/test'

import { CRM_LOGIN_URL } from '../../keywords/crm-home-page-login'

function crmUiSidebarRoot(page: Page) {
  return page.locator('aside.sider, aside, [class*="sidebar" i], [class*="side-menu" i], nav[aria-label]').first()
}

/**
 * 在左侧侧栏中点击与文案匹配的一项（全字匹配，避免误点子串）。
 * @param label 如 `资产`、`账户`（中/英需与当前界面语言一致）
 */
export async function crmUiClickSidebarByText(page: Page, label: string): Promise<void> {
  const re = new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)
  const scope = crmUiSidebarRoot(page)
  const item = scope
    .locator('a, .el-menu-item, li, [role=menuitem], button')
    .filter({ hasText: re })
    .first()
  await item.waitFor({ state: 'visible', timeout: 30_000 })
  await item.click({ timeout: 15_000 })
  await page.waitForLoadState('domcontentloaded')
}

/** 打开「资产」后的可选停留（如观察加载、录屏） */
export type CrmUiOpenAssetsOptions = {
  /** 点击后额外停留的毫秒数 */
  stayMs?: number
}

/**
 * 侧栏进入「资产」页。优先用 DOM 的 `a[href="/asset"]`（`sider-menu__link` 与线上一致），否则回退到整字「资产」。
 */
export async function crmUiOpenAssets(page: Page, options?: CrmUiOpenAssetsOptions): Promise<void> {
  const root = crmUiSidebarRoot(page)
  const byRoute = root.locator('a.sider-menu__link[href="/asset"], a[href="/asset"]').first()
  try {
    await byRoute.waitFor({ state: 'visible', timeout: 12_000 })
    await byRoute.click({ timeout: 15_000 })
  } catch {
    await crmUiClickSidebarByText(page, '资产')
  }
  await page.waitForLoadState('domcontentloaded')

  const stay = options?.stayMs ?? 0
  if (stay > 0) {
    await page.waitForTimeout(stay)
  }
}

/** 通过侧栏/入口进入「自动询价」 */
export type CrmUiOpenAutoInquiryOptions = {
  stayMs?: number
  /**
   * 若「自动询价」在子菜单中，先点侧栏一级菜单名（如 `交易`），再点「自动询价」
   */
  parentMenuLabel?: string
}

/**
 * 进入「自动询价」页面。
 * - 优先 `FARGO_AUTO_INQUIRY_HREF`：侧栏/页面内 `a[href*=` 匹配（如 `/flow/xxx`），联调时目录结构不同可设此变量。
 * - 否则在侧栏找整字 **自动询价**；再退回主区域第一个「自动询价」可点击项。
 */
export async function crmUiOpenAutoInquiry(
  page: Page,
  options?: CrmUiOpenAutoInquiryOptions,
): Promise<void> {
  if (options?.parentMenuLabel) {
    await crmUiClickSidebarByText(page, options.parentMenuLabel)
    await page.waitForTimeout(500)
  }

  const pathOrHref = process.env.FARGO_AUTO_INQUIRY_HREF?.trim()
  if (pathOrHref) {
    const link = page.locator(`a[href*="${pathOrHref}"]`).first()
    await link.waitFor({ state: 'visible', timeout: 20_000 })
    await link.click({ timeout: 15_000 })
  } else {
    const root = crmUiSidebarRoot(page)
    const tryClick = async (loc: ReturnType<Page['locator']>) => {
      await loc.waitFor({ state: 'visible', timeout: 10_000 })
      await loc.click({ timeout: 15_000 })
    }
    const chain: Array<() => ReturnType<Page['locator']>> = [
      () => root.locator('a, .el-menu-item, li, [role=menuitem], button').filter({ hasText: /^\s*自动询价\s*$/ }).first(),
      () => root.locator('a, .el-menu-item, li, [role=menuitem], button').filter({ hasText: /自动询价/ }).first(),
      () => page.getByRole('link', { name: /自动询价|智能询价/ }).first(),
      () => root.getByText(/自动询价|智能询价/).first(),
      () => page.getByText(/自动询价|智能询价/).first(),
      () => root.locator('a[href*="/inquiry"], a[href*="/Inquiry"], a[href*="/quote"], a[href*="/enquiry"]').first(),
    ]
    let done = false
    for (const get of chain) {
      const loc = get()
      try {
        await tryClick(loc)
        done = true
        break
      } catch {
        /* 下一种 */
      }
    }
    if (!done) {
      throw new Error(
        '未找到「自动询价」入口。请确认侧栏名称；或设环境变量 FARGO_AUTO_INQUIRY_HREF=链接 path 片段；或在 crmUiOpenAutoInquiry 传 parentMenuLabel 先点一级菜单。',
      )
    }
  }

  await page.waitForLoadState('domcontentloaded')
  const stay = options?.stayMs ?? 0
  if (stay > 0) {
    await page.waitForTimeout(stay)
  }
}

function crmUiAppOriginFromEnv(): string {
  return CRM_LOGIN_URL.replace(/\/login\/?$/i, '').replace(/\/$/, '') || 'https://t-fargo-crm.easyview.xyz'
}

/** 线上「交易 → 结构化产品 → 新建询价」页路径（与 URL 栏一致） */
export const CRM_UI_NEW_QUOTE_PATH = '/flow/structure-products/new-quote'

export type CrmUiOpenNewQuoteOptions = { stayMs?: number }

/**
 * 进入 **新建询价** 页（FCN/公共询价 等表单；侧栏在「交易 → 结构化产品」下）。
 * 默认直接 `page.goto(站点 + /flow/structure-products/new-quote)`，登录后 Cookie 会带上。
 * 可设 `FARGO_NEW_QUOTE_HREF` 覆盖 path（或完整 `https://` URL）。
 * 若直连失败，再尝试侧栏点 `交易` → 含 `new-quote` 或文案「新建询价」的链接。
 */
export async function crmUiOpenNewQuote(page: Page, options?: CrmUiOpenNewQuoteOptions): Promise<void> {
  const custom = process.env.FARGO_NEW_QUOTE_HREF?.trim()
  let fullUrl: string
  if (custom?.startsWith('http')) {
    fullUrl = custom
  } else if (custom) {
    const p = custom.startsWith('/') ? custom : `/${custom}`
    fullUrl = `${crmUiAppOriginFromEnv()}${p}`
  } else {
    fullUrl = `${crmUiAppOriginFromEnv()}${CRM_UI_NEW_QUOTE_PATH}`
  }

  try {
    await page.goto(fullUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  } catch {
    await crmUiClickSidebarByText(page, '交易')
    await page.waitForTimeout(500)
    const root = crmUiSidebarRoot(page)
    const byHref = root
      .locator('a[href*="/flow/structure-products/new-quote"]')
      .or(root.locator('a[href*="new-quote"]'))
      .first()
    if (await byHref.isVisible().catch(() => false)) {
      await byHref.click({ timeout: 15_000 })
    } else {
      const label = root.locator('a, .el-menu-item, [role=menuitem]').filter({ hasText: /^\s*新建询价\s*$/ }).first()
      await label.waitFor({ state: 'visible', timeout: 20_000 })
      await label.click({ timeout: 15_000 })
    }
    await page.waitForLoadState('domcontentloaded')
  }

  if (options?.stayMs) {
    await page.waitForTimeout(options.stayMs)
  }
}
