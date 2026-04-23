/**
 * 新建询价 — FCN 产品「产品条款」与接口 `bulkEnquiry[0]` 对齐的默认参数。
 * UI 文案为中文；`koType: Period End` 等英文枚举映射为线上常见选项名。
 */
import type { Locator, Page, Response } from '@playwright/test'

// --- 接口层（与提交体一致，供对照 / 复制到其它用例；nonce/signature 需实跑时替换）---

/**
 * 新建询价「标的」：在搜索框输入时会请求关联标的分页。
 * 完整 URL 随环境变化，例如 `https://t-fargo-crm.easyview.xyz` + {@link CRM_FCN_PRODUCT_RELATION_QUERY_PAGE}。
 * `dim` 为搜索关键词（可空串表示首屏/未输入）；`pageIndex`/`pageSize` 分页；`productListType`/`productType` 与产品/列表类型相关。
 * 鉴权与设备字段：`nonce`、`timestamp`、`signature`、`publicEmail`、`accountId`、`rootOrgId`、`deviceType`、`language`、`publicSource` 等由前端与登录态生成，实跑时每次不同。
 */
export const CRM_FCN_PRODUCT_RELATION_QUERY_PAGE =
  '/api/transaction/productRelation/queryPage' as const

/** 与线上一致抓包体（t-fargo-crm 示例；数值/字符串类型以实际为准） */
export type CrmProductRelationQueryPageBody = {
  dim: string
  pageIndex: number
  pageSize: number
  productListType: number
  productType: number
  nonce: string
  publicEmail: string
  publicSource: number
  timestamp: string
  accountId: number
  language: number
  signature: string
  rootOrgId: number
  deviceType: string
}

/** 单条 bbg 标的（示例：小米 1810 HK） */
export type CrmFcnBbgLeg = {
  id: number
  code: string
  name: string
  market: string
  nameEn: string
  codeExchange: string
  codeBloomberg: string
  /** ISIN，用于「选择ISIN/彭博代码」弹窗内搜索 */
  isin?: string
  [k: string]: unknown
}

/** `bulkEnquiry` 单行，与 FCN 提交 JSON 一致 */
export type CrmFcnBulkEnquiryRow = {
  currency: string
  solveFor: string
  koType: string
  koBarrier: string
  coupon: string
  upfrontNotePrice: string
  tenor: string
  barrierType: string
  observationFrequency: string
  effectiveDateOffset: string
  kiBarrier: string
  bbg: CrmFcnBbgLeg[]
}

/** 你提供的一份默认 `bulkEnquiry[0]` */
export const CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW: CrmFcnBulkEnquiryRow = {
  currency: 'USD',
  solveFor: 'strike',
  koType: 'Period End',
  koBarrier: '100',
  coupon: '12',
  upfrontNotePrice: '99',
  tenor: '6',
  barrierType: 'AKI',
  observationFrequency: '1',
  effectiveDateOffset: '10',
  kiBarrier: '75',
  bbg: [
    {
      id: 118,
      code: '1810',
      name: '小米集团',
      market: 'HK',
      nameEn: 'XIAOMI CORP-W',
      codeExchange: '01810',
      codeBloomberg: '1810 HK Equity',
      isin: 'KYG9830T1067',
    } as CrmFcnBbgLeg,
  ],
}

/**
 * 将 `bulkEnquiry[0]` 转为页面上要填的文案（中文侧栏 + 当前线上一期对照）。
 * `solveFor: strike` → 询价项「执行价」；`coupon` / `upfrontNotePrice` → 对应「年化票息(%)」/「票面价格(%)」；`koType: Period End` →「期末观察」。
 * 敲入：接口 `barrierType: "AKI"` 对应下拉 **美式敲入**（非字面 AKI）；`EKI` → 欧式敲入；不适用时多为 **不适用**。
 */
export function mapApiBarrierTypeToUiKnockInLabel(barrierType: string): string {
  const b = (barrierType || '').toUpperCase()
  if (b === 'AKI' || b === '美式敲入') {
    return '美式敲入'
  }
  if (b === 'EKI' || b === '欧式敲入') {
    return '欧式敲入'
  }
  if (b === 'NA' || b === 'N/A' || b === 'NONE' || b === '不适用') {
    return '不适用'
  }
  return barrierType
}

function mapApiSolveForToUiQuoteItem(solveFor: string): string {
  if (solveFor === 'strike') {
    return '执行价'
  }
  if (solveFor === 'coupon') {
    return '年化票息(%)'
  }
  if (solveFor === 'upfrontNotePrice' || solveFor === 'upfront' || solveFor === 'notional' || solveFor === 'face') {
    return '票面价格(%)'
  }
  return solveFor
}

/** 接口 `currency: USD` 等 → 中文界面下拉里常见「美元」等 */
export function mapApiCurrencyToUiLabel(code: string): string {
  const c = (code || '').trim().toUpperCase()
  const m: Record<string, string> = {
    USD: '美元',
    HKD: '港币',
    CNY: '人民币',
    CNH: '人民币',
    EUR: '欧元',
    GBP: '英镑',
    JPY: '日元',
  }
  return m[c] || code
}

export function crmUiMapBulkEnquiryToFormLabels(row: CrmFcnBulkEnquiryRow) {
  const first = row.bbg[0] as CrmFcnBbgLeg | undefined
  return {
    quoteItem: mapApiSolveForToUiQuoteItem(row.solveFor),
    /** 标的在 UI 中常为名称或 BBG，默认用本地名 */
    underlying: first?.name ? `${first.name}` : '1~4 标的',
    /** 与弹窗「选择ISIN/彭博代码」搜索框一致，优先用 ISIN */
    underlyingIsin: (first?.isin || '').trim(),
    knockOutMethod: row.koType === 'Period End' ? '期末观察' : row.koType,
    knockInMethod: mapApiBarrierTypeToUiKnockInLabel(row.barrierType),
    // 其余在 CRM_FCN_NEW_QUOTE_DEFAULTS 中直接对字段赋值
  }
}

// --- Playwright 填表默认值（与 {@link CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW} 同步）---

const mapped = crmUiMapBulkEnquiryToFormLabels(CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW)

/**
 * FCN 新建询价表单默认值（与 {@link CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW} 一致）。
 * 可 `overrides` 覆盖；与 UI：观察频率(月)、交割周期、敲入价(%) 等对应接口字段名见下方。
 */
export const CRM_FCN_NEW_QUOTE_DEFAULTS = {
  productTab: 'FCN' as const,
  quoteMode: '公共询价',
  termRowNumber: '1',
  currency: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.currency,
  underlying: mapped.underlying,
  underlyingIsin: mapped.underlyingIsin,
  quoteItem: mapped.quoteItem,
  strikePricePercent: '',
  knockOutMethod: mapped.knockOutMethod,
  knockOutPricePercent: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.koBarrier,
  annualCouponPercent: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.coupon,
  facePricePercent: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.upfrontNotePrice,
  termMonths: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.tenor,
  knockInMethod: mapped.knockInMethod,
  observationFrequency: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.observationFrequency,
  effectiveDateOffset: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.effectiveDateOffset,
  kiBarrierPercent: CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW.kiBarrier,
} as const

export type CrmFcnNewQuoteDefaults = typeof CRM_FCN_NEW_QUOTE_DEFAULTS
export type CrmFcnNewQuoteParamPatch = {
  [K in keyof CrmFcnNewQuoteDefaults]?: string
} & { productTab?: 'FCN' }

/** 接口整体示例：`quotationType:1` 公域询价，`productType:4` 与 FCN/结构化一致（以你环境为准） */
export const CRM_FCN_QUOTATION_API_SHAPE_EXAMPLE = {
  quotationType: 1,
  bulkEnquiry: [CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW],
  productType: 4,
} as const

// --- 页面操作 ---

/**
 * 新建询价 FCN「产品条款」为**左列文案 + 右列控件**分栏，不是单个 el-form-item 包一行；
 * 仍按 label 在经典表单中查找的写法会选不到 .el-select / input。
 */
function fcnLabelColumn(page: Page) {
  // 「产品条款」在左栏标题格内，「编号/货币/…」在**下一个兄弟**的列里
  return page
    .getByText('产品条款', { exact: true })
    .locator('..')
    .locator('..')
    .locator('> *')
    .filter({ has: page.getByText('编号', { exact: true }) })
    .first()
}

function fcnValueColumn(page: Page) {
  // 与 fcnLabelColumn 类似：从标题格上溯到 e252，再选含「复制/新增」的右块内数据列
  return page
    .getByText('产品条款', { exact: true })
    .locator('..')
    .locator('..')
    .locator('..')
    .locator('> *')
    .filter({ has: page.getByText('复制', { exact: true }) })
    .locator('> *')
    .last()
}

function fcnLabelMatchesField(leftCellText: string, field: string): boolean {
  const t = leftCellText.replace(/\s+/g, ' ').trim()
  const w = field.replace(/\s+/g, ' ').trim()
  if (t === w) {
    return true
  }
  if (w === '期限' && /^期限/.test(t)) {
    return true
  }
  if (w === '观察频率' && t.includes('观察频率')) {
    return true
  }
  if (w === '执行价' && t.includes('执行价')) {
    return true
  }
  return false
}

/**
 * 左列与行名匹配的第 i 行在右列对应单元格；若行数不一致则退回按左列下标取右列下标（尽量同序）。
 */
async function fcnProductTermsValueCell(page: Page, fieldLabel: string) {
  const left = fcnLabelColumn(page)
  const n = left.locator('> *')
  const count = await n.count()
  let idx = -1
  for (let i = 0; i < count; i += 1) {
    const raw = (await n.nth(i).innerText().catch(() => '')) || ''
    if (fcnLabelMatchesField(raw, fieldLabel)) {
      idx = i
      break
    }
  }
  if (idx < 0) {
    throw new Error(`FCN 产品条款: 无左列行「${fieldLabel}」`)
  }
  const valueCol = fcnValueColumn(page)
  const cells = valueCol.locator('> *')
  const nRight = await cells.count()
  if (idx < nRight) {
    return cells.nth(idx)
  }
  throw new Error(
    `FCN 产品条款: 行「${fieldLabel}」索引 ${idx} 但右列仅 ${nRight} 格`,
  )
}

function formItemByLabel(page: Page, label: string) {
  const pat = new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return page
    .locator('.el-form-item, tr, [class*="form-item" i]')
    .filter({ has: page.locator('label, .el-form-item__label, th, .cell, span').filter({ hasText: pat }) })
    .first()
}

function isUnderlyingQueryPageForOption(res: Response, option: string): boolean {
  const req = res.request()
  if (!req.url().includes(CRM_FCN_PRODUCT_RELATION_QUERY_PAGE) || res.status() >= 400) {
    return false
  }
  const o = option.trim()
  if (!o) {
    return true
  }
  const data = req.postData() || ''
  if (data.includes(o)) {
    return true
  }
  for (const w of o.split(/[\s,;]+/)) {
    if (w && data.includes(w)) {
      return true
    }
  }
  if (o.length > 0) {
    return data.includes(o.slice(0, Math.min(4, o.length)))
  }
  return false
}

/**
 * 标的行常为「搜索 + 展示」双 input，无外层 .el-select；输入后会 POST
 * {@link CRM_FCN_PRODUCT_RELATION_QUERY_PAGE}。先挂响应监听再 fill，在接口返回后选下拉（失败则短延迟兜底）。
 */
/**
 * 产品条款分栏中下拉：格内可能没有可独立定位的 `.el-select`，仅存在「请选择」的只读
 * `input`；用逗号并集一次定位，避免 `.or()` 与分栏里多个 input 时选错首元素。
 */
function fcnSelectOpenTargetFromCell(cell: Locator) {
  return cell
    .locator(
      [
        '.el-select',
        '[class*="_select" i]',
        'input[placeholder*="请选"]',
        'input[readonly]',
        'input:not([type=hidden])',
        '.el-input__inner',
        '[role=combobox]',
      ].join(', '),
    )
    .first()
}

/**
 * 标的：点击后出现「选择ISIN/彭博代码」弹窗时，在弹窗内用 **ISIN**（或关键词）搜索、勾行、确定。
 * 无弹窗时退化为内联下拉 + {@link CRM_FCN_PRODUCT_RELATION_QUERY_PAGE}。
 */
async function fcnPickUnderlyingInCell(page: Page, cell: Locator, searchTerm: string) {
  const st = searchTerm.trim()
  const input = cell.locator('input:not([type=hidden])').first()
  await input.waitFor({ state: 'visible', timeout: 8_000 })
  await input.click()
  const isinDialog = page
    .getByRole('dialog')
    .filter({ hasText: /选择ISIN|ISIN|彭博代码/ })
    .first()
  const opened = await isinDialog
    .waitFor({ state: 'visible', timeout: 5_000 })
    .then(() => true)
    .catch(() => false)
  if (opened) {
    const queryPromise = page.waitForResponse(
      (r) =>
        (r.url().includes(CRM_FCN_PRODUCT_RELATION_QUERY_PAGE) || r.url().includes('queryPage')) &&
        r.status() < 400,
      { timeout: 20_000 },
    )
    const searchField = isinDialog
      .locator('input:not([type=checkbox]):not([type=hidden])')
      .first()
      .or(isinDialog.getByRole('textbox').first())
    await searchField.fill(st)
    const searchBtn = isinDialog.getByRole('button', { name: /搜索/ })
    if (await searchBtn.isVisible().catch(() => false)) {
      await searchBtn.click()
    } else {
      await page.keyboard.press('Enter')
    }
    try {
      await queryPromise
    } catch {
      await page.waitForTimeout(500)
    }
    const row = isinDialog
      .locator('tbody tr, .el-table__body tr, tr[role=row], [class*=el-table__row]')
      .filter({ hasText: st })
      .first()
    await row.waitFor({ state: 'visible', timeout: 15_000 })
    const cb = row
      .locator('input[type=checkbox]')
      .or(row.locator('.el-checkbox__inner, .el-checkbox__input').first())
      .first()
    await cb.click({ force: true, timeout: 5_000 })
    const ok = isinDialog
      .getByRole('button', { name: /确定|确认/ })
      .or(isinDialog.getByText('确定', { exact: true }))
      .first()
    if (await ok.isVisible().catch(() => false)) {
      await ok.click()
    } else {
      await page.keyboard.press('Escape')
    }
    await isinDialog.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => undefined)
    await page.waitForTimeout(200)
    return
  }

  const queryPromise = page.waitForResponse(
    (r) => isUnderlyingQueryPageForOption(r, st),
    { timeout: 20_000 },
  )
  await input.fill(st)
  try {
    await queryPromise
  } catch {
    await page.waitForTimeout(400)
  }
  const inPop = page.locator(
    '.el-select-dropdown:visible, .el-popper:visible, [x-placement]:visible, .el-autocomplete-suggestion:visible',
  )
  const esc = st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const o = inPop
    .locator('.el-option, li, [role=option]')
    .filter({ hasText: new RegExp(esc, 'i') })
  if (await o.first().isVisible().catch(() => false)) {
    await o.first().click({ timeout: 8_000 })
  } else {
    await page.keyboard.press('Enter')
  }
  await page.waitForTimeout(200)
}

async function elSelectPick(page: Page, label: string, option: string) {
  if (!option) {
    return
  }
  const fcn = await page
    .getByText('产品条款', { exact: true })
    .isVisible()
    .catch(() => false)
  if (fcn) {
    const cell = await fcnProductTermsValueCell(page, label)
    if (label === '标的') {
      await fcnPickUnderlyingInCell(page, cell, option)
      return
    }
    const tri = fcnSelectOpenTargetFromCell(cell)
    await tri.scrollIntoViewIfNeeded().catch(() => undefined)
    await tri.click({ force: true, timeout: 12_000 })
    await page.waitForTimeout(200)
    const inPop = page
      .locator(
        '.el-select-dropdown:visible, .el-popper:visible, [x-placement]:visible, [class*=select-dropdown]:visible',
      )
      .last()
    await inPop.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined)
    const esc = option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pick = inPop
      .locator(
        [
          '.el-select-dropdown__item',
          '.el-option',
          'li',
          '[role=option]',
          '[role=menuitem]',
        ].join(', '),
      )
      .filter({ hasText: new RegExp(esc, 'i') })
      .or(inPop.getByText(option.trim(), { exact: true }))
      .first()
    await pick.waitFor({ state: 'visible', timeout: 10_000 })
    await pick.scrollIntoViewIfNeeded().catch(() => undefined)
    await pick.click({ timeout: 8_000, force: true })
    await page.waitForTimeout(150)
    return
  }
  const item = formItemByLabel(page, label)
  const tri = item.locator('.el-select, [class*="_select" i]').first()
  await tri.click({ timeout: 8_000 })
  await page.waitForTimeout(200)
  const inPop = page.locator('.el-select-dropdown:visible, .el-popper:visible, [x-placement]:visible')
  const opt = inPop
    .locator('.el-option, li, [role=option]')
    .filter({ hasText: new RegExp(`^\\s*${option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') })
  await opt.first().click({ timeout: 8_000 })
  await page.waitForTimeout(150)
}

type ElInputOpts = { visibleTimeoutMs?: number }

async function elInputInLabelBlock(
  page: Page,
  label: string,
  value: string,
  opts: ElInputOpts = {},
) {
  if (value === '') {
    return
  }
  const t = opts.visibleTimeoutMs ?? 10_000
  const fcn = await page
    .getByText('产品条款', { exact: true })
    .isVisible()
    .catch(() => false)
  if (fcn) {
    try {
      const cell = await fcnProductTermsValueCell(page, label)
      const input = cell.locator('input:not([type=hidden])').first()
      await input.waitFor({ state: 'visible', timeout: t })
      if (await input.isDisabled().catch(() => false)) {
        return
      }
      await input.clear()
      await input.fill(value)
      return
    } catch {
      /* 分栏中无 input 时走传统表单项 */
    }
  }
  const item = formItemByLabel(page, label)
  const input = item.locator('input:not([type=hidden])').first()
  await input.waitFor({ state: 'visible', timeout: t })
  await input.clear()
  await input.fill(value)
}

async function tryInput(page: Page, label: string, value: string, opts: ElInputOpts = {}) {
  if (!value) {
    return
  }
  try {
    await elInputInLabelBlock(page, label, value, opts)
  } catch {
    /* 页面无该列名时忽略 */
  }
}

async function trySelect(page: Page, label: string, value: string) {
  if (!value) {
    return
  }
  try {
    await elSelectPick(page, label, value)
  } catch {
    /* 忽略 */
  }
}

/**
 * 在**已在新建询价页**的前提下：选 FCN、选公共询价、按 {@link CRM_FCN_NEW_QUOTE_DEFAULTS} 填写（可 `overrides` 覆盖）。
 * 与 {@link CRM_FCN_BULK_ENQUIRY_DEFAULT_ROW} 同步；多出来的「观察频率 / 生效日 / 敲入价」用 try 填充，缺列不失败。
 */
export async function crmUiFillFcnNewQuoteDefaults(
  page: Page,
  overrides: CrmFcnNewQuoteParamPatch = {},
): Promise<void> {
  const p = { ...CRM_FCN_NEW_QUOTE_DEFAULTS, ...overrides } as CrmFcnNewQuoteDefaults
  // union 在 waitFor 时若多段同时可见会触发 strict mode；用 .first() 只等「任一」先出现
  const ready = page
    .getByRole('tab', { name: 'FCN', exact: true })
    .or(page.getByText('产品条款', { exact: true }))
    .or(page.getByText('公共询价', { exact: true }))
  await ready.first().waitFor({ state: 'visible', timeout: 60_000 })

  if (p.productTab === 'FCN') {
    const tab = page
      .getByRole('tab', { name: /^FCN$/ })
      .or(page.locator('.el-tabs__item, [role=tab], button, div[role=tab]').filter({ hasText: /^FCN$/ }))
      .first()
    if (await tab.isVisible().catch(() => false)) {
      await tab.click({ timeout: 8_000 })
      await page.waitForTimeout(400)
    }
  }

  const qm = page
    .getByText('公共询价', { exact: true })
    .or(page.getByRole('button', { name: '公共询价' }))
    .or(page.getByRole('radio', { name: /公共询价/ }))
  if (p.quoteMode === '公共询价' && (await qm.isVisible().catch(() => false))) {
    await qm.first().click({ timeout: 8_000 })
    await page.waitForTimeout(200)
  } else if (p.quoteMode && p.quoteMode !== '公共询价') {
    const alt = page
      .getByText(p.quoteMode, { exact: true })
      .or(page.getByRole('button', { name: p.quoteMode }))
      .first()
    if (await alt.isVisible().catch(() => false)) {
      await alt.click()
      await page.waitForTimeout(200)
    }
  }

  // 部分环境「编号」为只读文案无 input，短超时试填；失败则略过（行号常已为 1）
  await tryInput(page, '编号', p.termRowNumber, { visibleTimeoutMs: 1_500 })
  await elSelectPick(page, '货币', mapApiCurrencyToUiLabel(p.currency))
  await elSelectPick(page, '标的', p.underlyingIsin || p.underlying)
  await elSelectPick(page, '询价项', p.quoteItem)
  if (p.strikePricePercent) {
    await tryInput(page, '执行价(%)', p.strikePricePercent)
    await tryInput(page, '执行价', p.strikePricePercent)
  }
  await elSelectPick(page, '敲出方式', p.knockOutMethod)
  await tryInput(page, '敲出价(%)', p.knockOutPricePercent)
  await tryInput(page, '敲出价', p.knockOutPricePercent)
  await tryInput(page, '年化票息(%)', p.annualCouponPercent)
  await tryInput(page, '年化票息', p.annualCouponPercent)
  await tryInput(page, '票面价格(%)', p.facePricePercent)
  await tryInput(page, '票面价格', p.facePricePercent)
  await elInputInLabelBlock(page, '期限', p.termMonths)
  await elSelectPick(page, '敲入方式', p.knockInMethod)

  await trySelect(page, '观察频率(月)', p.observationFrequency)
  await trySelect(page, '观察频率', p.observationFrequency)
  await tryInput(page, '交割周期', p.effectiveDateOffset)
  await tryInput(page, '生效日偏移', p.effectiveDateOffset)
  await tryInput(page, '敲入价(%)', p.kiBarrierPercent)
  await tryInput(page, '敲入价', p.kiBarrierPercent)
}
