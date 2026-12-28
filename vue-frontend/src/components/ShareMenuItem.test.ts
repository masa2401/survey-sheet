import { defineComponent } from 'vue'

import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import ShareMenuItem from './ShareMenuItem.vue'

const Host = defineComponent({
  components: { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, ShareMenuItem },
  props: { itemProps: { type: Object, required: true } },
  emits: ['item-click'],
  template: `
    <DropdownMenu :open="true">
      <DropdownMenuTrigger>開く</DropdownMenuTrigger>
      <DropdownMenuContent>
        <ShareMenuItem v-bind="itemProps" @click="$emit('item-click')" />
      </DropdownMenuContent>
    </DropdownMenu>
  `,
})

const renderMenuItem = (props = {}) =>
  render(Host, {
    props: { itemProps: { icon: 'fa-solid fa-check', text: 'テスト', ...props } },
    global: { stubs: { 'font-awesome-icon': true } },
  })

const findMenuItem = () => screen.findByRole('menuitem')

describe('ShareMenuItem', () => {
  it('text が表示される', async () => {
    renderMenuItem({ text: 'ラベル' })
    expect(await findMenuItem()).toHaveTextContent('ラベル')
  })

  it('feedback が success のとき data-feedback が success になる', async () => {
    renderMenuItem({ feedback: 'success' })
    expect(await findMenuItem()).toHaveAttribute('data-feedback', 'success')
  })

  it('feedback が error のとき data-feedback が error になる', async () => {
    renderMenuItem({ feedback: 'error' })
    expect(await findMenuItem()).toHaveAttribute('data-feedback', 'error')
  })

  it('feedback を指定しないとき data-feedback が付与されない', async () => {
    renderMenuItem()
    expect(await findMenuItem()).not.toHaveAttribute('data-feedback')
  })

  it('disabled が true のとき data-disabled が付与される', async () => {
    renderMenuItem({ disabled: true })
    expect(await findMenuItem()).toHaveAttribute('data-disabled')
  })

  it('選択時に click イベントが emit される', async () => {
    const user = userEvent.setup()
    const { emitted } = renderMenuItem()

    await user.click(await findMenuItem())

    expect(emitted('item-click')).toBeTruthy()
  })
})
