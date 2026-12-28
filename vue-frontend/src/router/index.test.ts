import type { LocationQuery, RouteLocationNormalized } from 'vue-router'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'
import { wasReset } from '@/utils/versionCheck'

import router, { requiresAnswersGuard, versionResetGuard, visibleGroupsGuard } from './index'
import { ROUTES } from './routes'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
vi.mock('@/utils/versionCheck', () => ({ wasReset: vi.fn() }))

const ANSWERED_ITEM = itemKey('common', 1, 1)

describe('router', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.mocked(wasReset).mockReturnValue(false)
  })

  it('/top, /survey, /result, 未定義パスへそれぞれ遷移できる', async () => {
    await router.push(ROUTES.TOP)
    expect(router.currentRoute.value.name).toBe('top')

    await router.push(ROUTES.SURVEY)
    expect(router.currentRoute.value.name).toBe('survey')

    const store = useAnswerStore()
    store.setItemChecked(ANSWERED_ITEM, true)
    store.setItemValue(ANSWERED_ITEM, 3)
    await router.push(ROUTES.RESULT)
    expect(router.currentRoute.value.name).toBe('result')

    await router.push('/no-such-path')
    expect(router.currentRoute.value.name).toBe('notFound')
  })

  it('scrollBehavior: savedPosition がある場合、その値を返す', () => {
    const saved = { left: 0, top: 120 }
    const result = router.options.scrollBehavior?.(
      router.currentRoute.value,
      router.currentRoute.value,
      saved,
    )
    expect(result).toBe(saved)
  })

  it('scrollBehavior: savedPosition が無い場合、{ top: 0 } を返す', () => {
    const result = router.options.scrollBehavior?.(
      router.currentRoute.value,
      router.currentRoute.value,
      null,
    )
    expect(result).toEqual({ top: 0 })
  })
})

describe('requiresAnswersGuard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  const buildTo = (requiresAnswers: boolean, query: LocationQuery = {}): RouteLocationNormalized =>
    ({ meta: { requiresAnswers }, query }) as unknown as RouteLocationNormalized

  it('定義の読み込みに失敗した場合、回答が無くても /result にそのまま遷移できる（URL を変更しない）', () => {
    vi.mocked(getDefinition).mockReturnValue(null)
    useAnswerStore()
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('回答チェックの対象外のルート（/top・/survey など）では、そのまま遷移できる', () => {
    const next = vi.fn()
    requiresAnswersGuard(buildTo(false), {} as RouteLocationNormalized, next)
    expect(next).toHaveBeenCalledWith()
  })

  it('回答が1件も無い状態で /result にアクセスしようとすると、/top へリダイレクトされる', () => {
    useAnswerStore()
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('チェックしただけで評価が未選択の場合、/top へリダイレクトされる', () => {
    useAnswerStore().setItemChecked(ANSWERED_ITEM, true)
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('評価まで済んだ項目が1つ以上ある場合、/result にそのまま遷移できる', () => {
    const store = useAnswerStore()
    store.setItemChecked(ANSWERED_ITEM, true)
    store.setItemValue(ANSWERED_ITEM, 3)
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('URLに共有リンクのID（id=）が含まれる場合は、回答の有無に関わらず /result に遷移できる', () => {
    useAnswerStore()
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true, { id: 'shared-id' }), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('id= を含まない無関係な文字列（例: valid=）では共有リンクとして扱われず、回答が無い場合は /top へリダイレクトされる', () => {
    useAnswerStore()
    const next = vi.fn()

    requiresAnswersGuard(buildTo(true, { valid: 'x' }), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('現在の URL ではなく遷移先のクエリで判定する（遷移元が共有リンクでも、遷移先に id= が無い場合は対象外）', () => {
    useAnswerStore()
    window.location.hash = '/result?id=shared-id'
    const next = vi.fn()

    try {
      requiresAnswersGuard(buildTo(true), {} as RouteLocationNormalized, next)
    } finally {
      window.location.hash = ''
    }

    expect(next).toHaveBeenCalledWith(ROUTES.TOP)
  })
})

describe('versionResetGuard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    vi.mocked(wasReset).mockReturnValue(true)
  })

  const buildTo = (path: string, query: LocationQuery = {}): RouteLocationNormalized =>
    ({ path, query, meta: {} }) as unknown as RouteLocationNormalized

  it.each([ROUTES.SURVEY, ROUTES.RESULT, '/no-such-path'])(
    'バージョンが変わって回答を初期値に戻した場合、%s を開いても TOP へリダイレクトする',
    (path) => {
      const next = vi.fn()

      versionResetGuard(buildTo(path), {} as RouteLocationNormalized, next)

      expect(next).toHaveBeenCalledWith(ROUTES.TOP)
    },
  )

  it('バージョンが変わって回答を初期値に戻した場合も、TOP はそのまま開く', () => {
    const next = vi.fn()

    versionResetGuard(buildTo(ROUTES.TOP), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('バージョンが変わって回答を初期値に戻した場合も、共有ビュー（id=）はそのまま開く', () => {
    const next = vi.fn()

    versionResetGuard(
      buildTo(ROUTES.RESULT, { id: 'shared-id' }),
      {} as RouteLocationNormalized,
      next,
    )

    expect(next).toHaveBeenCalledWith()
  })

  it('回答を初期値に戻していない場合、どの画面もそのまま開く', () => {
    vi.mocked(wasReset).mockReturnValue(false)
    const next = vi.fn()

    versionResetGuard(buildTo(ROUTES.SURVEY), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('定義の読み込みに失敗した場合、URL を変更しない', () => {
    vi.mocked(getDefinition).mockReturnValue(null)
    const next = vi.fn()

    versionResetGuard(buildTo(ROUTES.SURVEY), {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })
})

describe('visibleGroupsGuard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  const toSurvey = {
    path: ROUTES.SURVEY,
    query: {},
    meta: { requiresGroups: true },
  } as unknown as RouteLocationNormalized

  const withoutAlwaysShownGroups = {
    ...testDefinition,
    survey: { groups: testDefinition.survey.groups.filter((group) => group.selectable) },
  }

  it('全員が回答するグループがある場合、回答ページを開く', () => {
    const next = vi.fn()

    visibleGroupsGuard(toSurvey, {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('全員が回答するグループが無く、何も選んでいない場合、TOP へリダイレクトする', () => {
    vi.mocked(getDefinition).mockReturnValue(withoutAlwaysShownGroups)
    const next = vi.fn()

    visibleGroupsGuard(toSurvey, {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('全員が回答するグループが無くても、選んだグループがある場合、回答ページを開く', () => {
    vi.mocked(getDefinition).mockReturnValue(withoutAlwaysShownGroups)
    useAnswerStore().setGroupSelected('first', true)
    const next = vi.fn()

    visibleGroupsGuard(toSurvey, {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('定義の読み込みに失敗した場合、URL を変更しない', () => {
    vi.mocked(getDefinition).mockReturnValue(null)
    const next = vi.fn()

    visibleGroupsGuard(toSurvey, {} as RouteLocationNormalized, next)

    expect(next).toHaveBeenCalledWith()
  })
})
