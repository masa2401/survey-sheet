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

  it('自分の回答は、組み立ての API に番号と値だけを送って表示する', async () => {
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

  it('名前が無いときは、見出しを Guest にする', async () => {
    renderPage({ userName: '' })
    await waitForReady()

    expect(screen.getByRole('heading', { name: 'Guestのアンケート' })).toBeInTheDocument()
  })

  it('名前を確定すると、ストアと見出しに入る', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '名前を確定する' }))

    expect(useAnswerStore().userName).toBe('山田太郎')
    expect(screen.getByRole('heading', { name: '山田太郎のアンケート' })).toBeInTheDocument()
  })

  it('保存の直前に入力中の名前を確定し、保存できたら名前を固定する', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '保存する直前' }))
    expect(commitDraft).toHaveBeenCalledOnce()
    expect(lock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '保存できた後' }))
    expect(lock).toHaveBeenCalledOnce()
  })

  it('「修正する」を押すと、アンケートページへ移る', async () => {
    const user = userEvent.setup()
    renderPage()
    await waitForReady()

    await user.click(screen.getByRole('button', { name: '修正する' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.SURVEY))
  })

  it('組み立てに失敗したら、結果の代わりに「再読み込み」だけの失敗の画面を出す', async () => {
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({ status: 'error' })
    renderPage()

    expect(
      await screen.findByRole('heading', { name: '読み込みに失敗しました' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
      '再読み込み',
    ])
  })

  it('バージョンが違ったら、新しい定義で読み込み直し、失敗の画面は出さない', async () => {
    vi.spyOn(apiUtils, 'previewSheet').mockResolvedValue({ status: 'versionMismatch' })
    renderPage()

    await waitFor(() => expect(restartWithNewVersion).toHaveBeenCalledOnce())
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  // ─── 共有リンクで開いた結果 ────────────────────────────────────

  it('共有リンクでは、保存したシートの名前と回答を表示し、閲覧者の回答は変えない', async () => {
    await openShared()
    renderPage()
    await waitForReady()

    expect(apiUtils.fetchSheet).toHaveBeenCalledExactlyOnceWith('sheet-1')
    expect(apiUtils.previewSheet).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: '佐藤のアンケート' })).toBeInTheDocument()
    expect(answeredItems()).toHaveLength(2)
    expect(useAnswerStore()).toMatchObject(ANSWER)
  })

  it('共有リンクでは、名前の編集・共有・修正を出さず、「自分もアンケートに答える」で TOP へ移る', async () => {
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
  ])('共有リンクの読み出しが %o なら、理由を出し、TOP へ戻れる', async (result, title, message) => {
    await openShared()
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue(result)
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByText(message)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'トップへ戻る' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(ROUTES.TOP))
  })

  // ─── PDF の生成への合図 ────────────────────────────────────────

  it('グループのアイコンを読み終えてから、PDF の準備ができた印を付ける', async () => {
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

  it('読み出しに失敗したら、PDF の生成に失敗の印を付ける', async () => {
    vi.spyOn(apiUtils, 'fetchSheet').mockResolvedValue({ status: 'error' })
    await openShared()
    const { container } = renderPage()

    await waitFor(() => expect(container.querySelector('[data-pdf-error]')).not.toBeNull())
    expect(container.querySelector('[data-pdf-ready]')).toBeNull()
  })
})
