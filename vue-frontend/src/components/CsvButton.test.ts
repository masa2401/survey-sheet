import { defineComponent } from 'vue'

import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { requestCsv } from '@/utils/api'
import { startDownload } from '@/utils/download'

import CsvButton from './CsvButton.vue'

vi.mock('@/utils/download', () => ({ startDownload: vi.fn() }))

const DOWNLOAD_URL = '/api/sheets/sheet-1/csv'

const Host = defineComponent({
  components: { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, CsvButton },
  props: { save: { type: Function, required: true } },
  emits: ['done'],
  template: `
    <DropdownMenu :open="true">
      <DropdownMenuTrigger>開く</DropdownMenuTrigger>
      <DropdownMenuContent>
        <CsvButton :save="save" @done="$emit('done')" />
      </DropdownMenuContent>
    </DropdownMenu>
  `,
})

const findMenuItem = () => screen.findByRole('menuitem')

describe('CsvButton', () => {
  const save = vi.fn()

  beforeEach(() => {
    vi.mocked(startDownload).mockReset()
    save.mockReset().mockResolvedValue({ downloadUrl: DOWNLOAD_URL })
  })

  const renderButton = () =>
    render(Host, { props: { save }, global: { stubs: { 'font-awesome-icon': true } } })

  it('押すまでは「CSVとして保存」と表示し、保存しない', async () => {
    renderButton()

    expect(await findMenuItem()).toHaveTextContent('CSVとして保存')
    expect(await findMenuItem()).not.toHaveAttribute('data-feedback')
    expect(save).not.toHaveBeenCalled()
  })

  it('押すとシートを保存し、生成された CSV をダウンロードする', async () => {
    const user = userEvent.setup()
    renderButton()

    await user.click(await findMenuItem())

    expect(save).toHaveBeenCalledExactlyOnceWith(requestCsv)
    expect(startDownload).toHaveBeenCalledExactlyOnceWith(DOWNLOAD_URL)
    expect(await findMenuItem()).toHaveTextContent('ダウンロード完了')
    expect(await findMenuItem()).toHaveAttribute('data-feedback', 'success')
  })

  it('保存中は「保存中...」と表示し、連続で押しても1回しか保存しない', async () => {
    save.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    renderButton()

    await user.click(await findMenuItem())
    await user.click(await findMenuItem())

    expect(await findMenuItem()).toHaveTextContent('保存中...')
    expect(save).toHaveBeenCalledOnce()
  })

  it('保存に失敗した場合、ダウンロードせずに失敗を表示する', async () => {
    save.mockResolvedValue(null)
    const user = userEvent.setup()
    renderButton()

    await user.click(await findMenuItem())

    expect(await findMenuItem()).toHaveTextContent('保存に失敗しました')
    expect(await findMenuItem()).toHaveAttribute('data-feedback', 'error')
    expect(startDownload).not.toHaveBeenCalled()
  })

  describe('結果を表示した後', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('成功の2秒後に done を発行する', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      const { emitted } = renderButton()

      await user.click(await findMenuItem())
      expect(emitted('done')).toBeUndefined()

      await vi.advanceTimersByTimeAsync(2000)
      expect(emitted('done')).toHaveLength(1)
    })

    it('失敗の2秒後に元の表示へ戻り、done は発行しない', async () => {
      save.mockResolvedValue(null)
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      const { emitted } = renderButton()

      await user.click(await findMenuItem())
      await vi.advanceTimersByTimeAsync(2000)

      expect(await findMenuItem()).toHaveTextContent('CSVとして保存')
      expect(await findMenuItem()).not.toHaveAttribute('data-feedback')
      expect(emitted('done')).toBeUndefined()
    })
  })
})
