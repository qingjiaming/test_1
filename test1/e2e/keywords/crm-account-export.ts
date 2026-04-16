import { expect, type Locator, type Page } from '@playwright/test'

/** Export 弹窗内三种报表类型（与页面上英文文案一致） */
export type CrmExportReportType = 'account' | 'position' | 'transaction'

export interface CrmExportModalOptions {
  /** 对应 Account Details / Position Details / Transaction Details */
  reportType: CrmExportReportType
  /** 是否点击 Confirm（会触发导出；默认 true） */
  confirm?: boolean
  /**
   * 统一时间范围起点 YYYY-MM-DD（与 `rangeEnd` 一起用于「时间段」）。
   * 默认：今年年初；Transaction 范围、或 Account/Position 出现范围控件时使用。
   */
  rangeStart?: string
  /**
   * 统一时间范围终点 YYYY-MM-DD。默认：今天。
   */
  rangeEnd?: string
  /**
   * Account / Position 单日选择：YYYY-MM-DD。不传则默认今天（见 `crmDefaultSingleExportDate`）。
   */
  reportDate?: string
  /**
   * Transaction Details：起始日（YYYY-MM-DD）；优先于 `rangeStart`。
   */
  transactionStartDate?: string
  /**
   * Transaction Details：结束日（YYYY-MM-DD）；优先于 `rangeEnd`。
   */
  transactionEndDate?: string
}

/** 与 Export 弹窗内单选项英文文案一致 */
const REPORT_LABEL_TEXT: Record<CrmExportReportType, string> = {
  account: 'Account Details',
  position: 'Position Details',
  transaction: 'Transaction Details',
}

/** 三种类型依次配置时用到的固定顺序 */
export const CRM_EXPORT_ALL_TYPES_ORDER: readonly CrmExportReportType[] = [
  'account',
  'position',
  'transaction',
]

/** 时间段默认值：今年 1 月 1 日（本地）～今天（当前时刻所在日期） */
function defaultExportPeriodRange(): { start: string; end: string } {
  const end = new Date()
  const start = new Date(end.getFullYear(), 0, 1)
  return {
    start: start.toLocaleDateString('en-CA'),
    end: end.toLocaleDateString('en-CA'),
  }
}

function todayEnCa(): string {
  return new Date().toLocaleDateString('en-CA')
}

function parseYmd(s: string): { y: number; m: number; d: number } {
  const [y, m, d] = s.trim().split('-').map((x) => Number.parseInt(x, 10))
  if (!y || !m || !d) {
    throw new Error(`Invalid YYYY-MM-DD: ${s}`)
  }
  return { y, m, d }
}

/**
 * 默认「时间段」导出：今年年初（本地）～今天。
 * 单日选择请用 {@link crmDefaultSingleExportDate}。
 */
export function crmDefaultExportDateRange(): { rangeStart: string; rangeEnd: string } {
  const { start, end } = defaultExportPeriodRange()
  return { rangeStart: start, rangeEnd: end }
}

/** 默认「只选一天」：今天（本地日期 YYYY-MM-DD）。 */
export function crmDefaultSingleExportDate(): string {
  return todayEnCa()
}

async function selectReportType(
  page: Page,
  dialog: Locator,
  reportType: CrmExportReportType,
): Promise<void> {
  const labelText = REPORT_LABEL_TEXT[reportType]
  const radio = dialog.getByRole('radio', { name: new RegExp(`^\\s*${labelText}\\s*$`, 'i') })
  await radio.click({ timeout: 10_000 }).catch(async () => {
    await dialog.locator('label, .el-radio').filter({ hasText: new RegExp(`^${labelText}$`, 'i') }).first().click({
      timeout: 10_000,
    })
  })
  await page.waitForTimeout(400)
}

/** Transaction Details：Transaction Date Range（Start Date - End Date）— 先填输入，不完整则在日历上点选 */
async function fillTransactionDateRange(
  dialog: Locator,
  page: Page,
  start: string,
  end: string,
): Promise<void> {
  const rangeInputs = dialog.locator(
    '.el-range-editor input, .el-date-editor--daterange input, .el-date-editor--datetimerange input',
  )
  const n = await rangeInputs.count()
  if (n >= 2) {
    await rangeInputs.nth(0).fill(start)
    await rangeInputs.nth(1).fill(end)
  } else {
    const byPlaceholder = dialog
      .locator(
        'input[placeholder*="Start Date" i], input[placeholder*="End Date" i], input[placeholder*="Start" i]',
      )
      .first()
    if (await byPlaceholder.isVisible().catch(() => false)) {
      await byPlaceholder.click()
      await byPlaceholder.fill(`${start} - ${end}`)
      await page.keyboard.press('Tab').catch(() => {})
    } else {
      const nearLabel = dialog.locator('div, section, form').filter({ hasText: /Transaction Date Range/i }).first()
      const inputsNear = nearLabel.locator('input:visible')
      const cnt = await inputsNear.count()
      if (cnt >= 2) {
        await inputsNear.nth(0).fill(start)
        await inputsNear.nth(1).fill(end)
      } else if (cnt === 1) {
        await inputsNear.first().fill(`${start} - ${end}`)
      }
    }
  }

  const i0 = rangeInputs.nth(0)
  const i1 = rangeInputs.nth(1)
  const v0 = n >= 2 ? await i0.inputValue().catch(() => '') : ''
  const v1 = n >= 2 ? await i1.inputValue().catch(() => '') : ''
  if (v0 && v1) {
    return
  }

  await pickDateRangeInCalendar(page, dialog, start, end)
}

/**
 * 在已弹出的 Element Plus 风格日期面板中，按 `title` / 单元格文本点选起止日，完成「选定时间范围」。
 */
async function pickDateRangeInCalendar(page: Page, dialog: Locator, start: string, end: string): Promise<void> {
  const editor = dialog.locator('.el-date-editor--daterange, .el-range-editor').first()
  await editor.click({ timeout: 8000 }).catch(() => dialog.locator('.el-range-editor').first().click())

  const popper = page.locator('.el-picker__popper, .el-popper').filter({ has: page.locator('.el-date-table, .el-picker-panel') }).last()
  await expect(popper).toBeVisible({ timeout: 12_000 })

  const clickByTitle = async (iso: string) => {
    const cell = popper.locator(`td[title="${iso}"], td[title^="${iso}"], .el-date-table-cell[data-day*="${iso}"]`).first()
    if (await cell.isVisible().catch(() => false)) {
      await cell.click()
      return true
    }
    return false
  }

  const { d: d0 } = parseYmd(start)
  const { d: d1 } = parseYmd(end)

  if ((await clickByTitle(start)) && (await clickByTitle(end))) {
    await page.keyboard.press('Escape').catch(() => {})
    return
  }

  await popper.locator('td.available').filter({ hasText: new RegExp(`^${d0}$`) }).first().click({ timeout: 5000 })
  await popper.locator('td.available').filter({ hasText: new RegExp(`^${d1}$`) }).first().click({ timeout: 5000 })
  await page.keyboard.press('Escape').catch(() => {})
}

/**
 * Account / Position：若出现范围控件则用 periodStart～periodEnd；
 * 若为单日选择器则用 singleDay（通常为今天）。
 */
async function fillReportDateAsOfOrRange(
  dialog: Locator,
  page: Page,
  periodStart: string,
  periodEnd: string,
  singleDay: string,
): Promise<void> {
  const hasRange = await dialog
    .locator('.el-date-editor--daterange, .el-range-editor')
    .first()
    .isVisible()
    .catch(() => false)
  if (hasRange) {
    await fillTransactionDateRange(dialog, page, periodStart, periodEnd)
    return
  }

  const dateStr = singleDay
  if (await reportDateAsOfEditor(dialog).isVisible().catch(() => false)) {
    await selectReportDateAsOfThenAssert(dialog, page, dateStr)
    await page.keyboard.press('Escape').catch(() => {})
    return
  }

  const scoped = dialog
    .locator('input[placeholder*="As Of" i], input[placeholder*="Please Select Date" i]')
    .first()
  if (await scoped.isVisible().catch(() => false)) {
    await scoped.click({ timeout: 3000 }).catch(() => {})
    await scoped.fill(dateStr).catch(async () => {
      await page.keyboard.type(dateStr, { delay: 15 })
    })
    const val = await scoped.inputValue().catch(() => '')
    if (!val || !val.includes(dateStr.slice(0, 4))) {
      await pickSingleDayInCalendar(page, dialog, dateStr)
    }
    await page.keyboard.press('Escape').catch(() => {})
    return
  }

  const generic = dialog
    .locator(
      'input[placeholder*="Date" i]:not([placeholder*="Start" i]):not([placeholder*="End" i]), .el-date-editor:not(.el-range-editor) input',
    )
    .first()
  if (await generic.isVisible().catch(() => false)) {
    await generic.click({ timeout: 3000 }).catch(() => {})
    await generic.fill(dateStr).catch(async () => {
      await page.keyboard.type(dateStr, { delay: 15 })
    })
    const val = await generic.inputValue().catch(() => '')
    if (!val) {
      await pickSingleDayInCalendar(page, dialog, dateStr)
    }
    await page.keyboard.press('Escape').catch(() => {})
    return
  }

  throw new Error(
    'Export 弹窗：未找到日期控件。请先选择报表日期后再确认导出；如页面结构有变请更新 crm-account-export.ts。',
  )
}

/** 切换报表类型后，等待对应日期区域渲染完成再填写（先日期、后 Confirm） */
async function waitForDateControlsAfterReportType(dialog: Locator, reportType: CrmExportReportType): Promise<void> {
  if (reportType === 'transaction') {
    await dialog
      .locator('.el-date-editor--daterange, .el-range-editor, input[placeholder*="Start Date" i]')
      .first()
      .waitFor({ state: 'visible', timeout: 25_000 })
    return
  }
  await dialog
    .locator(
      '.el-date-editor--daterange, .el-range-editor, .el-date-editor:not(.el-range-editor), input[placeholder*="As Of" i], input[placeholder*="Please Select" i], input[placeholder*="Date" i]',
    )
    .first()
    .waitFor({ state: 'visible', timeout: 25_000 })
}

/**
 * 与截图一致：「Report Date As Of *」+ 占位「Please Select Date」— 须在日历中点选日期，仅靠 input.fill 往往无法通过校验。
 */
function reportDateAsOfEditor(dialog: Locator): Locator {
  const fromLabel = dialog
    .locator('.el-form-item')
    .filter({ hasText: /Report Date\s+As\s+Of/i })
    .locator('.el-date-editor:not(.el-range-editor), .el-date-editor--date')
    .first()
  const fromPlaceholder = dialog
    .locator('.el-date-editor:not(.el-range-editor)')
    .filter({ has: dialog.locator('input[placeholder*="Please Select Date" i]') })
    .first()
  return fromLabel.or(fromPlaceholder)
}

async function pickSingleDayInCalendar(page: Page, dialog: Locator, isoDate: string): Promise<void> {
  const editor = reportDateAsOfEditor(dialog).or(
    dialog.locator('.el-date-editor:not(.el-range-editor), .el-date-editor--date').first(),
  )
  await editor.click({ timeout: 5000 }).catch(() => {})
  const popper = page.locator('.el-picker__popper, .el-popper').filter({ has: page.locator('.el-date-table') }).last()
  await expect(popper).toBeVisible({ timeout: 8000 }).catch(() => {})

  const cell = popper.locator(`td[title="${isoDate}"], td[title^="${isoDate}"]`).first()
  if (await cell.isVisible().catch(() => false)) {
    await cell.click()
    return
  }
  const { d } = parseYmd(isoDate)
  await popper.locator('td.available').filter({ hasText: new RegExp(`^${d}$`) }).first().click({ timeout: 5000 })
  await page.keyboard.press('Escape').catch(() => {})
}

/** 单日：先打开日历再点选日期，并等待校验错误消失（先选日期，再点 Confirm） */
async function selectReportDateAsOfThenAssert(
  dialog: Locator,
  page: Page,
  isoDate: string,
): Promise<void> {
  await pickSingleDayInCalendar(page, dialog, isoDate)

  await expect(dialog.getByText(/Please Select Report Date As Of/i)).not.toBeVisible({ timeout: 8000 }).catch(() => {})

  const asOfInput = reportDateAsOfEditor(dialog).locator('input').first()
  if ((await asOfInput.count()) > 0) {
    await expect(asOfInput).not.toHaveValue('', { timeout: 5000 }).catch(() => {})
  }
}

/** 关闭仍挂在页面上的日期选择器浮层，避免遮挡或导致 Confirm 仍处于禁用态 */
async function closeAnyOpenDatePicker(page: Page): Promise<void> {
  for (let i = 0; i < 5; i++) {
    const open = page.locator('.el-picker__popper:visible, .el-popper:has(.el-date-table):visible')
    if ((await open.count()) === 0) {
      break
    }
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(150)
  }
}

/**
 * 在已打开 Export 弹窗的前提下：选择报表类型、按类型填写条件字段、点 Confirm（或仅选类型）。
 * - Account / Position：单日选择器默认今天；时间段默认今年年初～今天
 * - Transaction：时间段默认今年年初～今天
 */
export async function crmFillExportModal(page: Page, options: CrmExportModalOptions): Promise<void> {
  const confirm = options.confirm !== false
  const dialog = page
    .locator('[role="dialog"], .el-dialog')
    .filter({ hasText: 'Export' })
    .first()

  await expect(dialog).toBeVisible({ timeout: 20_000 })

  await selectReportType(page, dialog, options.reportType)
  await waitForDateControlsAfterReportType(dialog, options.reportType)
  await page.waitForTimeout(300)

  const period = defaultExportPeriodRange()
  const startStr = options.transactionStartDate ?? options.rangeStart ?? period.start
  const endStr = options.transactionEndDate ?? options.rangeEnd ?? period.end

  if (options.reportType === 'transaction') {
    await fillTransactionDateRange(dialog, page, startStr, endStr)
  } else {
    const singleDay = options.reportDate ?? options.rangeEnd ?? crmDefaultSingleExportDate()
    await fillReportDateAsOfOrRange(
      dialog,
      page,
      options.rangeStart ?? period.start,
      options.rangeEnd ?? period.end,
      singleDay,
    )
  }

  await closeAnyOpenDatePicker(page)

  if (!confirm) {
    return
  }

  const confirmBtn = dialog.getByRole('button', { name: /^Confirm$/i })
  await expect(confirmBtn).toBeVisible({ timeout: 10_000 })
  await expect(confirmBtn).toBeEnabled({ timeout: 45_000 })
  await confirmBtn.click()

  await expect(dialog).toBeHidden({ timeout: 120_000 }).catch(() => {})
}

/**
 * 侧栏进入 Account 并等待主区域就绪（不点 Export）。
 */
export async function crmEnsureAccountPage(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded')

  const sidebar = page.locator('aside').first()

  const tryClickAccount = async (): Promise<boolean> => {
    const candidates = [
      () => sidebar.getByRole('link', { name: /^Account$/i }),
      () => sidebar.getByRole('menuitem', { name: /^Account$/i }),
      () =>
        sidebar
          .locator('.el-menu-item, [class*="menu-item"], li')
          .filter({ hasText: /^Account$/i })
          .first(),
      () => page.getByRole('navigation').getByRole('link', { name: /^Account$/i }),
      () => page.getByRole('menuitem', { name: /账户|Account/i }),
      () => page.getByRole('link', { name: /账户|Account/i }),
      () =>
        page
          .locator('.el-menu, .el-sub-menu, aside, nav, [class*="sidebar"]')
          .getByText(/^账户$|^Account$/i)
          .first(),
    ]
    for (const getLoc of candidates) {
      const loc = getLoc()
      try {
        await loc.waitFor({ state: 'visible', timeout: 6000 })
        await expect(loc).toBeEnabled({ timeout: 3000 })
        await loc.click({ timeout: 10_000 })
        return true
      } catch {
        /* next */
      }
    }
    return false
  }

  if (!(await tryClickAccount())) {
    throw new Error(
      '未找到侧栏「Account / 账户」。请对照 Fargo 左侧菜单在 crm-account-export.ts 中调整选择器。',
    )
  }

  await page.waitForLoadState('domcontentloaded')
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {})

  await expect(page).toHaveURL(/\/account/i, { timeout: 45_000 })
}

/**
 * 当前已在 Account 页时，点击主区域「Export」打开弹窗。
 */
export async function crmOpenAccountExportDialog(page: Page): Promise<void> {
  const exportClicked = await tryClickExportInAccountMain(page)
  if (!exportClicked) {
    throw new Error(
      '在 Account 账户页面未找到「Export / 导出」。请在该页打开开发者工具核对按钮结构并调整 crm-account-export.ts。',
    )
  }
}

/**
 * 进入 Account 后，将三种导出类型各配置一遍：每次打开 Export → 选类型 → 填对应字段 → Confirm。
 * 与 UI 一致：Transaction 与「时间段」控件默认今年年初～今天；单日控件默认今天；可用 `rangeStart` / `rangeEnd` / `reportDate` 覆盖。
 */
export async function crmAccountPageConfigureEachExportType(
  page: Page,
  base?: Omit<CrmExportModalOptions, 'reportType'>,
): Promise<void> {
  await crmEnsureAccountPage(page)

  const { rangeStart, rangeEnd } = crmDefaultExportDateRange()
  const start = base?.rangeStart ?? base?.transactionStartDate ?? rangeStart
  const end = base?.rangeEnd ?? base?.transactionEndDate ?? base?.reportDate ?? rangeEnd

  for (const reportType of CRM_EXPORT_ALL_TYPES_ORDER) {
    await crmOpenAccountExportDialog(page)
    await crmFillExportModal(page, {
      ...base,
      reportType,
      rangeStart: start,
      rangeEnd: end,
      transactionStartDate: base?.transactionStartDate ?? start,
      transactionEndDate: base?.transactionEndDate ?? end,
      reportDate: base?.reportDate ?? end,
      confirm: base?.confirm !== false,
    })
    await page.waitForTimeout(600)
  }
}

/**
 * 登录完成后：仅在 **Account 账户模块** 内操作——侧栏进入 Account，再点该页上的「Export / 导出」。
 * 不会跳转到 Client 列表等其它页面去点导出。
 *
 * @param modal 若传入，则在打开 Export 弹窗后继续选择报表类型并确认（与截图中 Export 对话框一致）。
 */
export async function crmClickAccountThenExport(
  page: Page,
  modal?: CrmExportModalOptions,
): Promise<void> {
  await crmEnsureAccountPage(page)

  const exportClicked = await tryClickExportInAccountMain(page)
  if (!exportClicked) {
    throw new Error(
      '在 Account 账户页面未找到「Export / 导出」。请在该页打开开发者工具核对按钮结构并调整 crm-account-export.ts。',
    )
  }

  if (modal) {
    await crmFillExportModal(page, modal)
  }
}

/** 与 Fargo Account 工具栏一致：在「Add Account」同父节点下找文案为 Export 的 button（避免 a11y 名与 Playwright 不一致）。 */
async function clickExportButtonViaDom(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
    const buttons = [...document.querySelectorAll('button')] as HTMLButtonElement[]
    const add = buttons.find((b) => /Add Account|添加账户/i.test(norm(b.textContent || '')))
    if (add?.parentElement) {
      const sib = [...add.parentElement.querySelectorAll('button')].find((b) => norm(b.textContent || '') === 'Export')
      if (sib) {
        sib.click()
        return true
      }
    }
    const lone = buttons.find((b) => norm(b.textContent || '') === 'Export')
    if (lone) {
      lone.click()
      return true
    }
    return false
  })
}

/**
 * Account 页点击「Export」。页面可能无 `<main>`；工具栏上 Export 与 Add Account 同容器。
 */
async function tryClickExportInAccountMain(page: Page): Promise<boolean> {
  await expect(page).toHaveURL(/\/account/i, { timeout: 5000 }).catch(() => {})

  if (await clickExportButtonViaDom(page)) {
    await page.waitForTimeout(400)
    return true
  }

  const mainOrRegion = page.locator('main, [role="main"]').first()

  const toolbarByNeighbors = page
    .locator('div')
    .filter({ has: page.getByRole('button', { name: /Add Account|添加账户/i }) })
    .filter({ has: page.getByRole('button', { name: /^Export$/i }) })
    .first()
    .getByRole('button', { name: /^Export$/i })

  const candidates = [
    () => toolbarByNeighbors,
    () =>
      page
        .getByRole('button', { name: /Add Account|添加账户/i })
        .locator('xpath=..')
        .getByRole('button', { name: /^Export$/i })
        .first(),
    () => page.locator('.el-button').filter({ hasText: /^Export$/i }).first(),
    () => page.getByRole('button', { name: /^Export$/i }).first(),
    () => page.getByRole('button', { name: /导出|Export/i }).first(),
    () =>
      mainOrRegion
        .locator('[class*="toolbar"], [class*="Toolbar"], [class*="header-actions"]')
        .getByRole('button', { name: /导出|Export/i })
        .first(),
    () => mainOrRegion.getByRole('button', { name: /导出|Export/i }).first(),
    () => mainOrRegion.locator('.el-button').filter({ hasText: /^Export$|^导出$/i }).first(),
    () => mainOrRegion.getByRole('menuitem', { name: /导出|Export/i }),
    () => mainOrRegion.getByRole('link', { name: /导出|Export/i }),
  ]
  for (const getLoc of candidates) {
    const loc = getLoc()
    try {
      await loc.waitFor({ state: 'visible', timeout: 12_000 })
      await loc.scrollIntoViewIfNeeded()
      await loc.click({ timeout: 15_000 })
      return true
    } catch {
      /* next */
    }
  }
  return false
}
