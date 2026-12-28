import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import * as apiUtils from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { startDownload } from '@/utils/download'

import ShareMenu from './ShareMenu.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
vi.mock('@/utils/download', () => ({ startDownload: vi.fn() }))

const SHARE_URL = 'https://example.com/#/result?id=sheet-1'

const PASS_THROUGH_STUB = { template: '<div><slot /></div>' }

const renderShareMenu = (userName = '山田') =>
  render(ShareMenu, {
    global: {
      plugins: [
        createTestingPinia({
          stubActions: false,
          initialState: { answer: { userName, checkedItems: { 'common:1:1': 3 } } },
        }),
      ],
      stubs: {
        'font-awesome-icon': true,
        Tooltip: PASS_THROUGH_STUB,
        TooltipTrigger: PASS_THROUGH_STUB,
        TooltipContent: PASS_THROUGH_STUB,
      },
    },
  })

const trigger = () => screen.getByRole('button', { name: '結果を印刷/共有' })
const menu = () => screen.queryByRole('menu')
const menuItem = (name: string) => screen.getByRole('menuitem', { name })

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(trigger())
  await screen.findByRole('menu')
}

describe('ShareMenu', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.mocked(startDownload).mockReset()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.spyOn(apiUtils, 'shareSheet').mockResolvedValue({
      status: 'success',
      data: { id: 'sheet-1', shareUrl: SHARE_URL },
    })
    vi.spyOn(apiUtils, 'requestCsv').mockResolvedValue({
      status: 'success',
      data: { id: 'sheet-1', downloadUrl: '/api/sheets/sheet-1/csv' },
    })
    vi.spyOn(apiUtils, 'requestPdf').mockResolvedValue({
      status: 'success',
      data: { id: 'sheet-1', downloadUrl: '/api/sheets/sheet-1/pdf' },
    })
    vi.spyOn(apiUtils, 'fetchPdfStatus').mockResolvedValue('ready')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('開くと、印刷・CSV・URL・PDF の4つを表示する。開いただけでは何も保存しない', async () => {
    const user = userEvent.setup()
    const { emitted } = renderShareMenu()

    await openMenu(user)

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual([
      '印刷する',
      'CSVとして保存',
      'URL共有',
      'PDFとして保存',
    ])
    expect(apiUtils.shareSheet).not.toHaveBeenCalled()
    expect(apiUtils.requestCsv).not.toHaveBeenCalled()
    expect(apiUtils.requestPdf).not.toHaveBeenCalled()
    expect(emitted('save')).toBeUndefined()
  })

  it('「印刷する」を押すと、ブラウザの印刷を開く', async () => {
    window.print = vi.fn()
    const user = userEvent.setup()
    renderShareMenu()
    await openMenu(user)

    await user.click(menuItem('印刷する'))

    expect(window.print).toHaveBeenCalledOnce()
  })

  // ─── URL の共有 ───────────────────────────────────────────────

  it('「URL共有」を押すと、メニューを閉じて、保存したシートの URL をダイアログに表示する', async () => {
    const user = userEvent.setup()
    renderShareMenu()
    await openMenu(user)

    await user.click(menuItem('URL共有'))

    expect(await screen.findByRole('dialog', { name: 'URL共有' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '共有URL' })).toHaveValue(SHARE_URL)
    await waitFor(() => expect(menu()).not.toBeInTheDocument())
  })

  it('URL のダイアログを閉じると、フォーカスが共有のボタンに戻る', async () => {
    const user = userEvent.setup()
    renderShareMenu()
    await openMenu(user)
    await user.click(menuItem('URL共有'))
    await screen.findByRole('dialog')

    await user.keyboard('{Escape}')

    await waitFor(() => expect(trigger()).toHaveFocus())
  })

  // ─── 保存の前後のイベント ─────────────────────────────────────

  it('保存の直前に save を、保存の完了後に saved を発行する', async () => {
    const user = userEvent.setup()
    const { emitted } = renderShareMenu()
    await openMenu(user)

    await user.click(menuItem('CSVとして保存'))

    expect(emitted('save')).toHaveLength(1)
    await waitFor(() => expect(emitted('saved')).toHaveLength(1))
  })

  it('保存に失敗した場合、saved を発行せず、メニューも開いたままにする', async () => {
    vi.spyOn(apiUtils, 'shareSheet').mockResolvedValue({ status: 'error' })
    const user = userEvent.setup()
    const { emitted } = renderShareMenu()
    await openMenu(user)

    await user.click(menuItem('URL共有'))

    expect(await screen.findByRole('menuitem', { name: '保存に失敗しました' })).toBeInTheDocument()
    expect(emitted('save')).toHaveLength(1)
    expect(emitted('saved')).toBeUndefined()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  // ─── ダウンロード ─────────────────────────────────────────────

  it.each([
    ['CSVとして保存', '/api/sheets/sheet-1/csv'],
    ['PDFとして保存', '/api/sheets/sheet-1/pdf'],
  ])('「%s」を押すと、自動でダウンロードし、2秒後にメニューを閉じる', async (name, url) => {
    vi.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderShareMenu()
    await openMenu(user)

    await user.click(menuItem(name))
    await vi.advanceTimersByTimeAsync(0)

    expect(startDownload).toHaveBeenCalledExactlyOnceWith(url)
    expect(menuItem('ダウンロード完了')).toBeInTheDocument()

    await vi.advanceTimersByTimeAsync(2000)
    expect(menu()).not.toBeInTheDocument()
  })

  it('PDF の生成中にメニューを閉じても、生成が完了するとダウンロードする', async () => {
    vi.useFakeTimers()
    vi.spyOn(apiUtils, 'fetchPdfStatus')
      .mockResolvedValueOnce('generating')
      .mockResolvedValue('ready')
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderShareMenu()
    await openMenu(user)
    await user.click(menuItem('PDFとして保存'))

    await user.keyboard('{Escape}')
    await vi.advanceTimersByTimeAsync(0)
    expect(menu()).not.toBeInTheDocument()
    expect(startDownload).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    expect(startDownload).toHaveBeenCalledOnce()
  })

  // ─── 名前が未入力 ─────────────────────────────────────────────

  it('名前が未入力の場合、押してもメニューを開かず、名前の入力欄がある最上部までスクロールする', async () => {
    const user = userEvent.setup()
    renderShareMenu('')
    expect(trigger()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('名前を入力すると、印刷・共有機能が利用できます')).toBeInTheDocument()

    await user.click(trigger())

    expect(menu()).not.toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })
})
