import { createMemoryHistory, createRouter } from 'vue-router'

import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import type { Definition } from '@/types'
import { ROUTES } from '@/utils/constants'
import { getDefinition } from '@/utils/definition'
import { clearReset, wasReset } from '@/utils/versionCheck'

import TopPage from './TopPage.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
vi.mock('@/utils/versionCheck', () => ({ wasReset: vi.fn(), clearReset: vi.fn() }))

const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: TopPage },
      { path: '/survey', component: { template: '<div />' } },
    ],
  })

const withGroups = (filter: (selectable: boolean) => boolean): Definition => ({
  ...testDefinition,
  survey: { groups: testDefinition.survey.groups.filter((group) => filter(group.selectable)) },
})

// ツールチップの表示の動きは e2e で確かめる。ここでは中身をそのまま出す
const PASS_THROUGH_STUB = { template: '<div><slot /></div>' }

const firstCheckbox = () => screen.getByRole('checkbox', { name: '選べるグループ1' })
const secondCheckbox = () => screen.getByRole('checkbox', { name: '選べるグループ2' })
const startButton = () => screen.getByRole('button', { name: 'アンケートを開始' })

describe('TopPage', () => {
  let router: ReturnType<typeof buildRouter>

  beforeEach(async () => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.mocked(wasReset).mockReturnValue(false)
    router = buildRouter()
    await router.push(ROUTES.TOP)
  })

  const renderTopPage = (selectedGroupIds: string[] = []) =>
    render(TopPage, {
      global: {
        plugins: [
          router,
          createTestingPinia({
            stubActions: false,
            initialState: { answer: { selectedGroupIds: [...selectedGroupIds] } },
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

  // ─── グループのカード ────────────────────────────────────────────

  it('選べるグループだけを、定義の順にカードで出す', () => {
    renderTopPage()

    expect(screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
      '選べるグループ1',
      '選べるグループ2',
    ])
  })

  it('選ぶ欄の見出しは、表示設定の見出しを出す', () => {
    renderTopPage()

    expect(
      screen.getByRole('heading', { name: '該当するカテゴリを選択してください(複数選択可)' }),
    ).toBeInTheDocument()
  })

  it('説明のあるグループは、説明をカードに結び付ける', () => {
    renderTopPage()

    expect(firstCheckbox()).toHaveAccessibleDescription('1つ目の選べるグループの説明')
  })

  it('説明が null のグループは、説明を出さず、結び付けもしない', () => {
    renderTopPage()

    expect(secondCheckbox()).not.toHaveAttribute('aria-describedby')
  })

  it('アイコンの URL があるグループだけ、カードにアイコンを出す', () => {
    const { container } = renderTopPage()

    const icons = container.querySelectorAll<HTMLElement>('[data-slot="survey-icon"]')
    expect(Array.from(icons, (icon) => icon.style.getPropertyValue('--icon'))).toEqual([
      'url(/api/icons/solid/desktop.svg)',
    ])
  })

  it('カードを選ぶとストアに足し、外すとストアから消す', async () => {
    const user = userEvent.setup()
    renderTopPage()
    const store = useAnswerStore()

    await user.click(firstCheckbox())
    expect(firstCheckbox()).toBeChecked()
    expect(store.selectedGroupIds).toEqual(['first'])

    await user.click(firstCheckbox())
    expect(firstCheckbox()).not.toBeChecked()
    expect(store.selectedGroupIds).toEqual([])
  })

  it('選んだグループは、開いたときから選んだ状態で出す', () => {
    renderTopPage(['second'])

    expect(secondCheckbox()).toBeChecked()
    expect(firstCheckbox()).not.toBeChecked()
  })

  // ─── 補足・看板・選ぶ欄の有無 ────────────────────────────────────

  it('全員が回答するグループがあれば、選ばない場合の補足を出す', () => {
    renderTopPage()

    expect(screen.getByText('選択しない場合は、共通の質問のみ表示されます')).toBeInTheDocument()
  })

  it('全員が回答するグループが無ければ、補足を出さない', () => {
    vi.mocked(getDefinition).mockReturnValue(withGroups((selectable) => selectable))
    renderTopPage()

    expect(
      screen.queryByText('選択しない場合は、共通の質問のみ表示されます'),
    ).not.toBeInTheDocument()
  })

  it('選べるグループが無ければ、選ぶ欄ごと出さない', () => {
    vi.mocked(getDefinition).mockReturnValue(withGroups((selectable) => !selectable))
    renderTopPage()

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  })

  it('看板は、段落ごとに出す', () => {
    vi.mocked(getDefinition).mockReturnValue({
      ...testDefinition,
      display: {
        ...testDefinition.display,
        top: { ...testDefinition.display.top, banner: ['1段落目', '2段落目'] },
      },
    })
    const { container } = renderTopPage()

    const paragraphs = container.querySelectorAll('[data-slot="top-banner"] p')
    expect(Array.from(paragraphs, (p) => p.textContent?.trim())).toEqual(['1段落目', '2段落目'])
  })

  it('看板が無ければ、看板の場所を出さない', () => {
    const { container } = renderTopPage()

    expect(container.querySelector('[data-slot="top-banner"]')).toBeNull()
  })

  // ─── 開始ボタン ──────────────────────────────────────────────────

  it('「アンケートを開始」を押すと /survey へ移る', async () => {
    const user = userEvent.setup()
    renderTopPage()

    await user.click(startButton())

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY))
  })

  it('全員が回答するグループが無く、何も選んでいなければ、押しても移らず、1枚目のカードへフォーカスを移す', async () => {
    vi.mocked(getDefinition).mockReturnValue(withGroups((selectable) => selectable))
    const user = userEvent.setup()
    renderTopPage()

    expect(startButton()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('1つ以上選択すると開始できます')).toBeInTheDocument()
    await user.click(startButton())

    expect(firstCheckbox()).toHaveFocus()
    expect(router.currentRoute.value.path).toBe(ROUTES.TOP)
  })

  it('全員が回答するグループが無くても、1つ選べば開始できる', async () => {
    vi.mocked(getDefinition).mockReturnValue(withGroups((selectable) => selectable))
    const user = userEvent.setup()
    renderTopPage()

    await user.click(secondCheckbox())
    await user.click(startButton())

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY))
  })

  // ─── 版が変わったときの一文 ──────────────────────────────────────

  it('版が変わって回答を戻したときは、一文を出し、印を下ろす', () => {
    vi.mocked(wasReset).mockReturnValue(true)
    renderTopPage()

    expect(screen.getByRole('status')).toHaveTextContent(
      'バージョンが変わったため、再度入力をお願いします',
    )
    expect(clearReset).toHaveBeenCalled()
  })

  it('戻していなければ、一文を出さない', () => {
    renderTopPage()

    expect(
      screen.queryByText('バージョンが変わったため、再度入力をお願いします'),
    ).not.toBeInTheDocument()
  })
})
