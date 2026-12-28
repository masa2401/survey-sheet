import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { copyFromInput } from '@/utils/shareUtils'

import ShareUrlDialog from './ShareUrlDialog.vue'

vi.mock('@/utils/shareUtils', () => ({ copyFromInput: vi.fn() }))

const URL = 'https://example.com/#/result?id=sheet-1'

describe('ShareUrlDialog', () => {
  beforeEach(() => {
    vi.mocked(copyFromInput).mockReset().mockResolvedValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const renderDialog = async () => {
    const result = render(ShareUrlDialog, {
      props: { url: URL, open: true },
      global: { stubs: { 'font-awesome-icon': true } },
    })
    await screen.findByRole('dialog', { name: 'URL共有' })
    return result
  }

  const urlInput = () => screen.getByRole<HTMLInputElement>('textbox', { name: '共有URL' })
  const copyButton = () => screen.getByRole('button', { name: /コピー/ })

  it('URL を表示し、コピーのボタンにフォーカスを移す。開いただけではコピーしない', async () => {
    await renderDialog()

    expect(urlInput()).toHaveValue(URL)
    expect(urlInput()).toHaveAttribute('readonly')
    await waitFor(() => expect(copyButton()).toHaveFocus())
    expect(copyFromInput).not.toHaveBeenCalled()
  })

  it('コピーすると「コピー完了」を2秒間表示し、ダイアログは開いたままにする', async () => {
    vi.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await renderDialog()

    await user.click(copyButton())

    expect(copyFromInput).toHaveBeenCalledExactlyOnceWith(urlInput())
    expect(copyButton()).toHaveTextContent('コピー完了')

    await vi.advanceTimersByTimeAsync(2000)
    expect(copyButton()).toHaveTextContent(/^コピー$/)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('コピーできない場合、エラーを表示して URL を選択し、次に成功するとエラーを消す', async () => {
    vi.mocked(copyFromInput).mockResolvedValueOnce(false)
    const user = userEvent.setup()
    await renderDialog()

    await user.click(copyButton())

    expect(screen.getByRole('alert')).toHaveTextContent('コピーできませんでした')
    expect(urlInput().selectionEnd! - urlInput().selectionStart!).toBe(URL.length)
    expect(copyButton()).not.toHaveTextContent('コピー完了')

    await user.click(copyButton())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(copyButton()).toHaveTextContent('コピー完了')
  })

  it('「閉じる」を押すと、ダイアログを閉じる', async () => {
    const user = userEvent.setup()
    const { emitted } = await renderDialog()

    await user.click(screen.getByRole('button', { name: '閉じる' }))

    expect(emitted('update:open')).toEqual([[false]])
  })
})
