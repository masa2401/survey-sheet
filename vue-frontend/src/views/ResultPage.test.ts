import { createMemoryHistory, createRouter } from 'vue-router'

import { createTestingPinia } from '@pinia/testing'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/router/routes'
import { useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import { testSheetGroups } from '@/testing/sheet'
import * as apiUtils from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { waitForImages } from '@/utils/images'
import { restartWithNewVersion } from '@/utils/versionCheck'

import ResultPage from './ResultPage.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
vi.mock('@/utils/versionCheck', () => ({ restartWithNewVersion: vi.fn() }))
// jsdom は画像を読み込まない
vi.mock('@/utils/images', () => ({ waitForImages: vi.fn() }))

const ANSWER = {
  version: 'test-version',
  userName: '山田',
  checkedItems: { 'common:1:2': 3, 'second:1:1': 5 },
}

const commitDraft = vi.fn()
const lock = vi.fn()

const NAME_HEADING_STUB = {
  props: ['initialName', 'displayName', 'suffix'],
  emits: ['commit'],
  setup: () => ({ commitDraft, lock }),
  template: `
    <h2>{{ displayName }}{{ suffix }}</h2>
    <button @click="$emit('commit', '山田太郎')">名前を確定する</button>
  `,
}

const SHARE_MENU_STUB = {
  emits: ['save', 'saved'],
  template: `
    <button @click="$emit('save')">保存する直前</button>
    <button @click="$emit('saved')">保存できた後</button>
  `,
}

const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: ROUTES.RESULT, component: ResultPage },
      { path: ROUTES.SURVEY, component: { template: '<div />' } },
      { path: ROUTES.TOP, component: { template: '<div />' } },
    ],
  })

describe('ResultPage', () => {
  let router: ReturnType<typeof buildRouter>

  beforeEach(async () => {
    commitDraft.mockReset()
    lock.mockReset()
    vi.mocked(restartWithNewVersion).mockReset()
    vi.mocked(waitForImages).mockReset().mockResolvedValue(undefined)
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({
      status: 'success',
      data: { groups: testSheetGroups },
    })
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue({
      status: 'success',
      userName: '佐藤',
      groups: testSheetGroups,
    })
    router = buildRouter()
    await router.push(ROUTES.RESULT)
  })

  /** 共有リンクで開いた状態にする。ResultPage はクエリを setup で読むため、描画より前に呼ぶ */
  const openShared = () => router.push({ path: ROUTES.RESULT, query: { id: 'sheet-1' } })

  const renderPage = (answer: Record<string, unknown> = {}) =>
    render(ResultPage, {
      global: {
        plugins: [
          router,
          createTestingPinia({
            stubActions: false,
            initialState: { answer: { ...structuredClone(ANSWER), ...answer } },
          }),
        ],
        stubs: {
          'font-awesome-icon': true,
          EditableNameHeading: NAME_HEADING_STUB,
          ShareMenu: SHARE_MENU_STUB,
        },
      },
    })

  const waitForReady = () =>
    waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())

  /** 評価の説明の一覧も `listitem` なので、評価の値を持つ行だけを取り出す */
  const answeredItems = () =>
    screen
      .getAllByRole('listitem')
      .map((item) => item.textContent)
      .filter((text) => /\(\d\/5\)/.test(text))

  // ─── 自分の結果 ────────────────────────────────────────────────

  it('自分の回答は、プレビューの API に番号と値だけを送信して表示する', async () => {
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
    await waitForReady()

    expect(apiUtils.previewSheet).toHaveBeenCalledExactlyOnceWith({
      version: 'test-version',
      groups: [
        { id: 'common', questions: [{ id: 1, items: [{ id: 2, value: 3 }] }] },
        { id: 'second', questions: [{ id: 1, items: [{ id: 1, value: 5 }] }] },
      ],
    })
    expect(apiUtils.fetchSheet).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: '山田のアンケート' })).toBeInTheDocument()
  })

  it('グループ・設問・項目の文言と評価を、応答の順に表示する', async () => {
    renderPage()
    await waitForReady()

    expect(screen.getByText('共通')).toBeInTheDocument()
    expect(screen.getByText('選べるグループ2')).toBeInTheDocument()
    expect(screen.getByText('ツール')).toBeInTheDocument()
    const items = answeredItems()
    expect(items).toHaveLength(2)
    expect(items[0]).toMatch(/ツールB\s*★★★☆☆\s*\(3\/5\)/)
    expect(items[1]).toMatch(/制作A\s*★★★★★\s*\(5\/5\)/)
  })

  it('名前が無い場合、見出しを Guest にする', async () => {
    renderPage({ userName: '' })
    await waitForReady()

    expect(screen.getByRole('heading', { name: 'Guestのアンケート' })).toBeInTheDocument()
  })

  it('名前を確定すると、ストアと見出しに反映する', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '名前を確定する' }))

    expect(useAnswerStore().userName).toBe('山田太郎')
    expect(screen.getByRole('heading', { name: '山田太郎のアンケート' })).toBeInTheDocument()
  })

  it('保存の直前に入力中の名前を確定し、保存の完了後に名前を固定する', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '保存する直前' }))
    expect(commitDraft).toHaveBeenCalledOnce()
    expect(lock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '保存できた後' }))
    expect(lock).toHaveBeenCalledOnce()
  })

  it('「修正する」を押すと、アンケートページへ遷移する', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '修正する' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY))
  })

  it('プレビューの取得に失敗した場合、結果の代わりに「再読み込み」だけのエラー画面を表示する', async () => {
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({ status: 'error' })
    renderPage()

    expect(
      await screen.findByRole('heading', { name: '読み込みに失敗しました' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
      '再読み込み',
    ])
  })

  it('バージョンが異なる場合、新しい定義で再読み込みし、エラー画面は表示しない', async () => {
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({ status: 'versionMismatch' })
    renderPage()

    await waitFor(() => expect(restartWithNewVersion).toHaveBeenCalledOnce())
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  // ─── 共有リンクで開いた結果 ────────────────────────────────────

  it('共有リンクでは、保存したシートの名前と回答を表示し、閲覧者の回答は変更しない', async () => {
    await openShared()
    renderPage()
    await waitForReady()

    expect(apiUtils.fetchSheet).toHaveBeenCalledExactlyOnceWith('sheet-1')
    expect(apiUtils.previewSheet).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: '佐藤のアンケート' })).toBeInTheDocument()
    expect(answeredItems()).toHaveLength(2)
    expect(useAnswerStore()).toMatchObject(ANSWER)
  })

  it('共有リンクでは、名前の編集・共有・修正を表示せず、「自分もアンケートに答える」で TOP へ遷移する', async () => {
    await openShared()
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    expect(screen.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
      '自分もアンケートに答える',
    ])
    await user.click(screen.getByRole('button', { name: '自分もアンケートに答える' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
    expect(useAnswerStore()).toMatchObject(ANSWER)
  })

  it.each([
    [
      { status: 'expired', expiryDays: 5 } as const,
      'リンクの有効期限が切れています',
      /有効期限（5日間）が切れています/,
    ],
    [{ status: 'notFound' } as const, 'リンクが見つかりません', /存在しないか、削除された/],
    [{ status: 'error' } as const, '読み込みに失敗しました', /時間をおいて再度お試しください/],
  ])('共有リンクの取得が %o の場合、理由を表示し、TOP へ戻れる', async (result, title, message) => {
    await openShared()
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue(result)
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByText(message)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'トップへ戻る' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
  })

  // ─── Gotenberg 向けの属性 ──────────────────────────────────────

  it('グループのアイコンの読み込みが終わってから、data-pdf-ready を付与する', async () => {
    let finishLoading!: () => void
    vi.mocked(waitForImages).mockReturnValue(
      new Promise((resolve) => {
        finishLoading = resolve
      }),
    )
    await openShared()
    const { container } = renderPage()
    await waitForReady()

    expect(waitForImages).toHaveBeenCalledExactlyOnceWith(['/api/icons/solid/briefcase.svg'])
    expect(container.querySelector('[data-pdf-ready]')).toBeNull()

    finishLoading()
    await waitFor(() => expect(container.querySelector('[data-pdf-ready]')).not.toBeNull())
  })

  it('シートの取得に失敗した場合、data-pdf-error を付与する', async () => {
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue({ status: 'error' })
    await openShared()
    const { container } = renderPage()

    await waitFor(() => expect(container.querySelector('[data-pdf-error]')).not.toBeNull())
    expect(container.querySelector('[data-pdf-ready]')).toBeNull()
  })
})
