<script setup lang="ts">
type Stat = {
  label: string
  value: string
  hint: string
}

type Reminder = {
  id: string
  date: string
  house: string
  room: string
  tenant: string
  amount: number
}

type Point = {
  x: number
  y: number
}

const stats: Stat[] = [
  { label: '本月利润', value: '¥0', hint: '本月暂无入账' },
  { label: '待收金额', value: '¥1,222', hint: '2 笔未收' },
  { label: '闲置房间', value: '1', hint: '可继续出租' },
  { label: '入住率', value: '50%', hint: '1 / 2 间在租' },
  { label: '总房间数', value: '2', hint: '当前房产' },
  { label: '账号截止日期', value: '2026-07-10', hint: '已过期' },
]

const reminders: Reminder[] = [
  { id: 'rent-1', date: '2025-07-10', house: '123123', room: '17栋1002', tenant: '新租客', amount: 2259 },
  { id: 'rent-2', date: '2025-07-10', house: '123123', room: '17栋1002', tenant: '新租客', amount: 2259 },
]

const months = [
  '2024-09',
  '2024-10',
  '2024-11',
  '2024-12',
  '2025-01',
  '2025-02',
  '2025-03',
  '2025-04',
  '2025-05',
  '2025-06',
  '2025-07',
  '2025-08',
  '2025-09',
]

const income = [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 11, 1, 0]
const expense = [0, 0, 0, 0, 0, 0, 0, 0, 0, -1, -11, -1, 0]
const profit = income.map((value, index) => value + expense[index]!)

const series = [
  { name: '收入', color: '#f08a24', values: income },
  { name: '支出', color: '#2f9e6b', values: expense },
  { name: '利润', color: '#2f6bff', values: profit },
]

const chart = {
  width: 720,
  height: 280,
  min: -15,
  max: 15,
  pad: { left: 44, right: 12, top: 16, bottom: 36 },
}

const yTicks = [15, 10, 5, 0, -5, -10, -15]

const menus = ['房屋管理', '租客管理', '水电管理', '我的账本', '设置']

function money(amount: number): string {
  return `¥${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

function xAt(index: number): number {
  const inner = chart.width - chart.pad.left - chart.pad.right
  return chart.pad.left + (index * inner) / (months.length - 1)
}

function yAt(value: number): number {
  const inner = chart.height - chart.pad.top - chart.pad.bottom
  return chart.pad.top + ((chart.max - value) / (chart.max - chart.min)) * inner
}

function pointsFor(values: number[]): Point[] {
  return values.map((value, index) => ({ x: xAt(index), y: yAt(value) }))
}

function linePath(values: number[]): string {
  return pointsFor(values)
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')
}

const plotted = series.map((item) => ({
  ...item,
  d: linePath(item.values),
  points: pointsFor(item.values),
}))

const monthLabels = months
  .map((label, index) => ({ label, index }))
  .filter((item) => item.index % 2 === 0)
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">最常用出租屋管理系统</div>
      <label class="property">
        房产
        <select aria-label="房产">
          <option>aa</option>
        </select>
      </label>
      <div class="account">admin</div>
    </header>

    <div class="body">
      <aside class="sider" aria-label="主导航">
        <div v-for="menu in menus" :key="menu" class="menu">{{ menu }}</div>
      </aside>

      <main class="main">
        <h1>数据汇总</h1>

        <section class="stats" aria-label="经营指标">
          <article v-for="stat in stats" :key="stat.label" class="stat">
            <p class="stat__label">{{ stat.label }}</p>
            <p class="stat__value" data-testid="stat-value">{{ stat.value }}</p>
            <p class="stat__hint">{{ stat.hint }}</p>
          </article>
        </section>

        <section class="board">
          <article class="panel">
            <header class="panel__head">
              <h2>年度财务收支走势</h2>
              <p>单位：万元</p>
            </header>
            <svg
              class="chart"
              :viewBox="`0 0 ${chart.width} ${chart.height}`"
              role="img"
              aria-label="年度财务收支走势，单位万元"
            >
              <g>
                <line
                  v-for="tick in yTicks"
                  :key="tick"
                  :x1="chart.pad.left"
                  :x2="chart.width - chart.pad.right"
                  :y1="yAt(tick)"
                  :y2="yAt(tick)"
                  class="chart__grid"
                />
                <text
                  v-for="tick in yTicks"
                  :key="`label-${tick}`"
                  :x="chart.pad.left - 8"
                  :y="yAt(tick) + 4"
                  class="chart__axis"
                  text-anchor="end"
                >
                  {{ tick }}
                </text>
                <text
                  v-for="item in monthLabels"
                  :key="item.label"
                  :x="item.index === months.length - 1 ? chart.width - 4 : xAt(item.index)"
                  :y="chart.height - 12"
                  class="chart__axis"
                  :text-anchor="item.index === months.length - 1 ? 'end' : 'middle'"
                >
                  {{ item.label }}
                </text>
              </g>
              <g v-for="item in plotted" :key="item.name">
                <path :d="item.d" :stroke="item.color" class="chart__line" />
                <circle
                  v-for="(point, index) in item.points"
                  :key="`${item.name}-${index}`"
                  :cx="point.x"
                  :cy="point.y"
                  r="3"
                  :fill="item.color"
                />
              </g>
            </svg>
            <ul class="legend">
              <li v-for="item in series" :key="item.name">
                <span class="legend__swatch" :style="{ background: item.color }"></span>
                {{ item.name }}
              </li>
            </ul>
          </article>

          <div class="side">
            <article class="panel">
              <header class="panel__head">
                <h2>收租提醒</h2>
                <p>2 笔逾期</p>
              </header>
              <ul class="reminders">
                <li v-for="item in reminders" :key="item.id" class="reminder">
                  <time :datetime="item.date">{{ item.date }}</time>
                  <div class="reminder__who">
                    <p>{{ item.house }} · {{ item.room }}</p>
                    <p>{{ item.tenant }}</p>
                  </div>
                  <strong data-testid="reminder-amount">{{ money(item.amount) }}</strong>
                </li>
              </ul>
            </article>

            <article class="panel">
              <header class="panel__head">
                <h2>合同提醒</h2>
              </header>
              <p class="empty" data-testid="contract-empty">暂无即将到期的合同</p>
            </article>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
:global(*) ,
:global(*::before),
:global(*::after) {
  box-sizing: border-box;
}

:global(body) {
  margin: 0;
  background: #f3f5f8;
}

.shell {
  min-height: 100vh;
  background: #f3f5f8;
  color: #1f2430;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 20px;
  height: 56px;
  padding: 0 20px;
  background: #fff;
  border-bottom: 1px solid #e6eaf0;
}

.brand {
  color: #1677ff;
  font-size: 16px;
  font-weight: 650;
  white-space: nowrap;
}

.property {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #5c6573;
  font-size: 14px;
}

.property select,
.account {
  height: 32px;
  padding: 0 10px;
  border: 1px solid #d9e0ea;
  border-radius: 6px;
  background: #fff;
  color: #1f2430;
}

.account {
  display: grid;
  place-items: center;
  margin-left: auto;
  min-width: 72px;
}

.body {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: calc(100vh - 56px);
}

.sider {
  padding: 12px;
  background: #fff;
  border-right: 1px solid #e6eaf0;
}

.menu {
  padding: 12px 14px;
  border-radius: 8px;
  color: #3d4654;
  font-size: 14px;
}

.main {
  padding: 20px;
}

h1 {
  margin: 0 0 16px;
  font-size: 20px;
  font-weight: 650;
}

.stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(148px, 1fr));
  gap: 12px;
}

.stat,
.panel {
  background: #fff;
  border: 1px solid #e6eaf0;
  border-radius: 10px;
}

.stat {
  min-width: 0;
  padding: 14px 16px 12px;
}

.stat__label,
.stat__hint,
.panel__head p,
.reminder__who p {
  margin: 0;
}

.stat__label {
  color: #6b7380;
  font-size: 13px;
}

.stat__value {
  margin: 8px 0 4px;
  overflow: hidden;
  font-size: 22px;
  font-weight: 680;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat__hint {
  color: #98a0ad;
  font-size: 12px;
  white-space: nowrap;
}

.board {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 0.9fr);
  gap: 12px;
  margin-top: 12px;
}

.panel {
  padding: 16px 16px 12px;
}

.panel__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
}

.panel__head p {
  color: #8b93a1;
  font-size: 12px;
  white-space: nowrap;
}

.chart {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 8px;
}

.chart__grid {
  stroke: #e8edf3;
  stroke-width: 1;
}

.chart__axis {
  fill: #8b93a1;
  font-size: 11px;
}

.chart__line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.legend {
  display: flex;
  gap: 16px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  color: #5c6573;
  font-size: 13px;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend__swatch {
  width: 16px;
  height: 3px;
  border-radius: 99px;
}

.side {
  display: grid;
  gap: 12px;
  align-content: start;
}

.reminders {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.reminder {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid #f0f2f5;
}

.reminder time {
  color: #8b93a1;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.reminder__who p:first-child {
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reminder__who p:last-child {
  margin-top: 2px;
  color: #8b93a1;
  font-size: 12px;
}

.reminder strong {
  color: #e23d3d;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.empty {
  margin: 28px 0 20px;
  color: #98a0ad;
  font-size: 14px;
  text-align: center;
}

@media (max-width: 1180px) {
  .stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .board {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 800px) {
  .body {
    grid-template-columns: 1fr;
  }

  .sider {
    display: none;
  }

  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .brand {
    display: none;
  }
}
</style>
