import { describe, it, expect } from 'vitest'

import { mount } from '@vue/test-utils'
import App from '../App.vue'

describe('首页看板', () => {
  it('六个指标的数值各自完整显示', () => {
    const wrapper = mount(App)

    expect(wrapper.findAll('[data-testid="stat-value"]').map((node) => node.text())).toEqual([
      '¥0',
      '¥1,222',
      '1',
      '50%',
      '2',
      '2026-07-10',
    ])
  })

  it('收租金额单独成列，不再和房间名挤在一起', () => {
    const wrapper = mount(App)
    const amount = wrapper.get('[data-testid="reminder-amount"]')

    expect(amount.text()).toBe('¥2,259')
    expect(amount.element.parentElement?.textContent).toContain('17栋1002')
  })

  it('没有到期合同时显示空状态', () => {
    const wrapper = mount(App)

    expect(wrapper.get('[data-testid="contract-empty"]').text()).toBe('暂无即将到期的合同')
  })
})
