import { createMemoryHistory, createRouter } from 'vue-router'

import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/router/routes'
import { testDefinition } from '@/testing/definition'
import { testSheetGroups } from '@/testing/sheet'
import * as apiUtils from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import ResultPage from '@/views/ResultPage.vue'

import App from './App.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
// jsdom は画像を読み込まない
vi.mock('@/utils/images', () => ({ waitForImages: async () => {} }))

/**
 * ページ単体のテストでは `<router-view>` と `<transition mode="out-in">` を通らないため、
 * 「URL は変わったが次のページが描画されない」「同じページのままクエリだけ変わっても表示が変わらない」
 * といった不具合を検出できない。ここでは App.vue を描画し、遷移後に実際に表示される内容を検証する。
 */
const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: ROUTES.TOP, component: { template: '<p>トップページ</p>' } },
      { path: ROUTES.SURVEY, component: { template: '<p>アンケートページ</p>' } },
      { path: ROUTES.RESULT, component: ResultPage },
    ],
  })

describe('App（ページ遷移）', () => {
  let router: ReturnType<typeof buildRouter>

  beforeEach(async () => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({
      status: 'success',
      data: { groups: testSheetGroups },
    })
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue({
      status: 'success',
      userName: '共有ユーザー',
      groups: testSheetGroups,
    })
    router = buildRouter()
    await router.push(ROUTES.RESULT)
  })

  const renderApp = () =>
    render(App, {
      global: {
        plugins: [
          router,
          createTestingPinia({
            stubActions: false,
            initialState: { answer: { userName: '自分', checkedItems: { 'common:1:2': 3 } } },
          }),
        ],
        stubs: {
          // 既定ではスタブに置き換わり、out-in の待機が発生しなくなるため、実際のコンポーネントを使う
          transition: false,
          TheHeader: true,
          TheFooter: true,
          'font-awesome-icon': true,
          ShareMenu: { template: '<button>共有メニュー</button>' },
        },
      },
    })

  // 名前の入力欄の見出しは、幅を決めるための非表示の文字を含むので、部分一致で探す
  const findHeading = (name: string) =>
    screen.findByRole('heading', { name: new RegExp(`${name}.*のアンケート$`) })

  it('結果ページで「修正する」を押すと、アンケートページが描画される', async () => {
    const user = userEvent.setup()
    renderApp()
    await findHeading('自分')

    await user.click(screen.getByRole('button', { name: '修正する' }))

    expect(await screen.findByText('アンケートページ')).toBeInTheDocument()
  })

  it('エラー画面で「トップへ戻る」を押すと、トップページが描画される', async () => {
    await router.push({ path: ROUTES.RESULT, query: { id: 'sheet-1' } })
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue({ status: 'notFound' })
    const user = userEvent.setup()
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'トップへ戻る' }))

    expect(await screen.findByText('トップページ')).toBeInTheDocument()
  })

  it('自分の結果ページから共有リンクへクエリだけ変わる遷移をすると、共有シートに切り替わる', async () => {
    renderApp()
    await findHeading('自分')

    await router.push({ path: ROUTES.RESULT, query: { id: 'sheet-1' } })

    expect(await findHeading('共有ユーザー')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '自分もアンケートに答える' })).toBeInTheDocument()
  })

  it('共有シートから自分の結果ページへクエリだけ変わる遷移をすると、自分のシートに切り替わる', async () => {
    await router.push({ path: ROUTES.RESULT, query: { id: 'sheet-1' } })
    renderApp()
    await findHeading('共有ユーザー')

    await router.push(ROUTES.RESULT)

    expect(await findHeading('自分')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '共有メニュー' })).toBeInTheDocument()
  })
})

describe('App（定義の読み込みに失敗した場合）', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(null)
  })

  it('URL に対応するページの代わりに、エラー画面を表示する', async () => {
    const router = buildRouter()
    await router.push(ROUTES.SURVEY)

    render(App, {
      global: {
        plugins: [router, createTestingPinia()],
        stubs: { TheHeader: true, TheFooter: true, 'font-awesome-icon': true },
      },
    })

    expect(screen.getByRole('heading', { name: '読み込みに失敗しました' })).toBeInTheDocument()
    expect(screen.queryByText('アンケートページ')).not.toBeInTheDocument()
  })
})
