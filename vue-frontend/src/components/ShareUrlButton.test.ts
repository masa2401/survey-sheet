import { defineComponent } from 'vue'

import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { shareSheet } from '@/utils/api'

import ShareUrlButton from './ShareUrlButton.vue'

const SHARE_URL = 'https://example.com/#/result?id=sheet-1'

const Host = defineComponent({
  components: { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, ShareUrlButton },
  props: { save: { type: Function, required: true } },
  emits: ['shared'],
  template: `
    <DropdownMenu :open="true">
      <DropdownMenuTrigger>開く</DropdownMenuTrigger>
      <DropdownMenuContent>
        <ShareUrlButton :save="save" @shared="$emit('shared', $event)" />
      </DropdownMenuContent>
    </DropdownMenu>
  `,
})

const findMenuItem = () => screen.findByRole('menuitem')

describe('ShareUrlButton', () => {
  const save = vi.fn()

  beforeEach(() => {
    save.mockReset().mockResolvedValue({ shareUrl: SHARE_URL })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const renderButton = () =>
    render(Host, { props: { save }, global: { stubs: { 'font-awesome-icon': true } } })

  it('押すまでは「URL共有」と表示し、保存もしない', async () => {
    renderButton()

    expect(await findMenuItem()).toHaveTextContent('URL共有')
    expect(save).not.toHaveBeenCalled()
  })

  it('押すとシートを保存し、バックエンドが組み立てた URL を渡す', async () => {
    const user = userEvent.setup()
    const { emitted } = renderButton()

    await user.click(await findMenuItem())

    expect(save).toHaveBeenCalledExactlyOnceWith(shareSheet)
    expect(emitted('shared')).toEqual([[SHARE_URL]])
  })

  it('保存中は「保存中...」と表示し、続けて押しても1回しか保存しない', async () => {
    save.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    renderButton()

    await user.click(await findMenuItem())
    await user.click(await findMenuItem())

    expect(await findMenuItem()).toHaveTextContent('保存中...')
    expect(save).toHaveBeenCalledOnce()
  })

  it('保存に失敗したら、URL を渡さずに失敗を2秒表示し、元の表示へ戻る', async () => {
    vi.useFakeTimers()
    save.mockResolvedValue(null)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { emitted } = renderButton()

    await user.click(await findMenuItem())
    expect(await findMenuItem()).toHaveTextContent('保存に失敗しました')
    expect(await findMenuItem()).toHaveAttribute('data-feedback', 'error')
    expect(emitted('shared')).toBeUndefined()

    await vi.advanceTimersByTimeAsync(2000)
    expect(await findMenuItem()).toHaveTextContent('URL共有')
  })
})
