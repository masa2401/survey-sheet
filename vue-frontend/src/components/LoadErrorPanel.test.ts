import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LoadErrorPanel from './LoadErrorPanel.vue'

const renderPanel = () =>
  render(LoadErrorPanel, { global: { stubs: { 'font-awesome-icon': true } } })

describe('LoadErrorPanel', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('見出しと本文を表示する', () => {
    renderPanel()

    expect(screen.getByRole('heading', { name: '読み込みに失敗しました' })).toBeInTheDocument()
    expect(
      screen.getByText('一時的な問題で読み込めませんでした。時間をおいて再度お試しください。'),
    ).toBeInTheDocument()
  })

  it('ボタンは「再読み込み」だけを表示する', () => {
    renderPanel()

    expect(screen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['再読み込み'])
  })

  it('「再読み込み」を押すと、ページを再読み込みする', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: '再読み込み' }))

    expect(reload).toHaveBeenCalledOnce()
  })

  it('Gotenberg が描画の失敗と判定できるよう、data-pdf-error を付与する', () => {
    renderPanel()

    const heading = screen.getByRole('heading', { name: '読み込みに失敗しました' })
    expect(heading.closest('[data-pdf-error]')).not.toBeNull()
  })
})
