import { createMemoryHistory, createRouter } from 'vue-router'

import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/router/routes'
import { itemKey } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

import SurveyPage from './SurveyPage.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/survey', component: SurveyPage },
      { path: '/result', component: { template: '<div />' } },
    ],
  })

const TOOL_A = itemKey('common', 1, 1)

const LEVEL_REQUIRED = 'チェックを入れた項目には、評価の選択が必須です。'
const NO_ANSWERS = '1つ以上の項目に回答してから次へ進んでください'
const SUBMIT_HINT = 'すべてのチェック項目に評価を選択してください'

describe('SurveyPage', () => {
  let router: ReturnType<typeof buildRouter>

  beforeEach(async () => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    router = buildRouter()
    await router.push(ROUTES.SURVEY)
  })

  const renderPage = (
    state: { selectedGroupIds?: string[]; checkedItems?: Record<string, number | null> } = {},
  ) =>
    render(SurveyPage, {
      global: {
        plugins: [
          router,
          createTestingPinia({
            stubActions: false,
            initialState: {
              answer: {
                selectedGroupIds: [...(state.selectedGroupIds ?? [])],
                checkedItems: { ...state.checkedItems },
              },
            },
          }),
        ],
        stubs: { 'font-awesome-icon': true },
      },
    })

  const groupHeadings = () =>
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent?.trim())

  const submit = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole('button', { name: '次へ進む' }))

  // ─── 表示 ────────────────────────────────────────────────────

  it('案内に尺度の名前を含め、凡例を表示する', () => {
    renderPage()

    expect(
      screen.getByText('以下の質問で該当する項目を選択後、評価を選択してください。'),
    ).toBeInTheDocument()
    expect(screen.getByText('★★★★★： 高い')).toBeInTheDocument()
  })

  it('全員が回答するグループは、選ばなくても表示する', () => {
    renderPage()

    expect(groupHeadings()).toEqual(['共通'])
  })

  it('選んだグループを、選んだ順ではなく定義の順に表示する', () => {
    renderPage({ selectedGroupIds: ['second', 'first'] })

    expect(groupHeadings()).toEqual(['共通', '選べるグループ1', '選べるグループ2'])
  })

  it('アイコンの URL があるグループだけ、見出しにアイコンを表示する', () => {
    const { container } = renderPage({ selectedGroupIds: ['first', 'second'] })

    const icons = container.querySelectorAll<HTMLElement>('[data-slot="survey-icon"]')
    expect(Array.from(icons, (icon) => icon.style.getPropertyValue('--icon'))).toEqual([
      'url(/api/icons/solid/briefcase.svg)',
      'url(/api/icons/solid/desktop.svg)',
    ])
  })

  // ─── 送信 ────────────────────────────────────────────────────

  it('回答が1件も無い場合は遷移せず、回答が無いことを示すエラーを表示する', async () => {
    const user = userEvent.setup()
    renderPage()

    await submit(user)

    expect(screen.getByText(NO_ANSWERS)).toBeInTheDocument()
    expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY)
  })

  it('評価が未選択の項目がある場合は遷移せず、エラーと警告を表示し、送信ボタンを無効にする', async () => {
    const user = userEvent.setup()
    renderPage({ checkedItems: { [TOOL_A]: null } })

    await submit(user)

    expect(screen.getByText(LEVEL_REQUIRED)).toBeInTheDocument()
    expect(screen.getByText('評価を選択してください')).toBeInTheDocument()
    expect(screen.getByText(SUBMIT_HINT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '次へ進む' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY)
  })

  it('評価を選んでから送信すると、結果ページへ遷移する', async () => {
    const user = userEvent.setup()
    renderPage({ checkedItems: { [TOOL_A]: 3 } })

    await submit(user)

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.RESULT))
  })

  it('エラーの後に評価を選ぶと、エラーが消えて送信ボタンが有効になる', async () => {
    const user = userEvent.setup()
    renderPage({ checkedItems: { [TOOL_A]: null } })
    await submit(user)

    await user.click(screen.getByRole('radio', { name: '評価 2: やや低い' }))

    expect(screen.queryByText(LEVEL_REQUIRED)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '次へ進む' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('回答が無いエラーの後にチェックを入れると、そのエラーが消え、新しいエラーも表示しない', async () => {
    const user = userEvent.setup()
    renderPage()
    await submit(user)

    await user.click(screen.getByRole('checkbox', { name: 'ツールA' }))

    expect(screen.queryByText(NO_ANSWERS)).not.toBeInTheDocument()
    expect(screen.queryByText(LEVEL_REQUIRED)).not.toBeInTheDocument()
  })
})
