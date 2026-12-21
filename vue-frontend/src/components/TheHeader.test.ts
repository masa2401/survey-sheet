import { createMemoryHistory, createRouter } from 'vue-router'

import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { ROUTES } from '@/utils/constants'
import { getDefinition } from '@/utils/definition'

import TheHeader from './TheHeader.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const buildRouter = async (initialPath = '/') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/survey', component: { template: '<div />' } },
    ],
  })
  await router.push(initialPath)
  return router
}

const iconOf = (container: Element) =>
  container.querySelector<HTMLElement>('[data-slot="survey-icon"]')

const renderHeader = (router: Awaited<ReturnType<typeof buildRouter>>) =>
  render(TheHeader, { global: { plugins: [router], stubs: { 'font-awesome-icon': true } } })

describe('TheHeader', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  it('表示設定のアプリ名を表示する', async () => {
    const router = await buildRouter()
    renderHeader(router)

    expect(
      screen.getByRole('button', { name: 'テストのアンケート（TOPページ）' }),
    ).toBeInTheDocument()
    expect(screen.getByText('テストのアンケート')).toBeInTheDocument()
  })

  it('表示設定のアイコンを、アプリ名の横に出す', async () => {
    const router = await buildRouter()
    const { container } = renderHeader(router)

    expect(iconOf(container)?.style.getPropertyValue('--icon')).toBe(
      'url(/api/icons/solid/pen-to-square.svg)',
    )
  })

  it('アイコンの URL が無ければ、アイコンを出さない', async () => {
    vi.mocked(getDefinition).mockReturnValue({
      ...testDefinition,
      icons: { ...testDefinition.icons, app: null },
    })
    const router = await buildRouter()
    const { container } = renderHeader(router)

    expect(iconOf(container)).toBeNull()
  })

  it('トップページ以外でタイトルをクリックするとトップへ遷移する', async () => {
    const user = userEvent.setup()
    const router = await buildRouter('/survey')
    renderHeader(router)

    await user.click(
      screen.getByRole('button', { name: 'テストのアンケート（トップページへ戻る）' }),
    )

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
  })

  it('トップページでタイトルをクリックしても push は呼ばれない', async () => {
    const user = userEvent.setup()
    const router = await buildRouter()
    const pushSpy = vi.spyOn(router, 'push')
    renderHeader(router)

    await user.click(screen.getByRole('button', { name: 'テストのアンケート（TOPページ）' }))

    expect(pushSpy).not.toHaveBeenCalled()
  })

  it('読み込みに失敗したときは、固定のアプリ名を、押せない見出しとして表示する', async () => {
    vi.mocked(getDefinition).mockReturnValue(null)
    const router = await buildRouter('/survey')
    const { container } = renderHeader(router)

    expect(screen.getByRole('heading', { level: 1, name: 'アンケート' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /アンケート/ })).not.toBeInTheDocument()
    expect(iconOf(container)).toBeNull()
  })
})
