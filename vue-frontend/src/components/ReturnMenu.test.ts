import { createMemoryHistory, createRouter } from 'vue-router'

import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/router/routes'
import { useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

import ReturnMenu from './ReturnMenu.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const ANSWER = {
  userName: '山田',
  selectedGroupIds: ['first'],
  checkedItems: { 'common:1:1': 3 },
}

const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/result', component: { template: '<div />' } },
    ],
  })

describe('ReturnMenu', () => {
  let router: ReturnType<typeof buildRouter>

  beforeEach(async () => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    router = buildRouter()
    await router.push(ROUTES.RESULT)
  })

  const renderReturnMenu = () =>
    render(ReturnMenu, {
      global: {
        plugins: [
          router,
          createTestingPinia({
            stubActions: false,
            initialState: { answer: structuredClone(ANSWER) },
          }),
        ],
        stubs: { 'font-awesome-icon': true },
      },
    })

  const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'トップへ戻る' }))
    await screen.findByRole('menu')
  }

  const openConfirm = async (user: ReturnType<typeof userEvent.setup>) => {
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: '最初からやり直す' }))
    await screen.findByRole('alertdialog', { name: '最初からやり直しますか？' })
  }

  it('ボタンを押しただけでは遷移せず、2つの戻り方を表示する', async () => {
    const user = userEvent.setup()
    renderReturnMenu()

    await openMenu(user)

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual([
      'そのまま戻る',
      '最初からやり直す',
    ])
    expect(router.currentRoute.value.path).toBe(ROUTES.RESULT)
  })

  it('「そのまま戻る」を選ぶと、名前と回答を残して TOP へ遷移する', async () => {
    const user = userEvent.setup()
    renderReturnMenu()
    await openMenu(user)

    await user.click(screen.getByRole('menuitem', { name: 'そのまま戻る' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
    expect(useAnswerStore()).toMatchObject(ANSWER)
  })

  it('「最初からやり直す」を選んだだけでは、確認ダイアログを表示するだけで何も消さない', async () => {
    const user = userEvent.setup()
    renderReturnMenu()

    await openConfirm(user)

    expect(screen.getByText('名前と回答がすべて消えます。')).toBeInTheDocument()
    expect(useAnswerStore()).toMatchObject(ANSWER)
    expect(router.currentRoute.value.path).toBe(ROUTES.RESULT)
  })

  it('確認ダイアログでキャンセルすると、何も消さずに結果ページに残る', async () => {
    const user = userEvent.setup()
    renderReturnMenu()
    await openConfirm(user)

    await user.click(screen.getByRole('button', { name: 'キャンセル' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(useAnswerStore()).toMatchObject(ANSWER)
    expect(router.currentRoute.value.path).toBe(ROUTES.RESULT)
  })

  it('確認ダイアログを閉じると、フォーカスが「トップへ戻る」のボタンに戻る', async () => {
    const user = userEvent.setup()
    renderReturnMenu()
    await openConfirm(user)

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.getByRole('button', { name: 'トップへ戻る' })).toHaveFocus())
  })

  it('確認ダイアログで「最初からやり直す」を押すと、名前と回答を消して TOP へ遷移する', async () => {
    const user = userEvent.setup()
    renderReturnMenu()
    await openConfirm(user)

    await user.click(screen.getByRole('button', { name: '最初からやり直す' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
    expect(useAnswerStore()).toMatchObject({
      userName: '',
      selectedGroupIds: [],
      checkedItems: {},
    })
  })
})
