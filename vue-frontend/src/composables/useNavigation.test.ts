import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/utils/constants'

import { useNavigation } from './useNavigation'

const push = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

describe('useNavigation', () => {
  beforeEach(() => {
    push.mockClear()
  })

  it('goToTop: ROUTES.TOP へ遷移する', () => {
    const { goToTop } = useNavigation()
    goToTop()
    expect(push).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('goToSurvey: ROUTES.SURVEY へ遷移する', () => {
    const { goToSurvey } = useNavigation()
    goToSurvey()
    expect(push).toHaveBeenCalledWith(ROUTES.SURVEY)
  })

  it('goToResult: ROUTES.RESULT へ遷移する', () => {
    const { goToResult } = useNavigation()
    goToResult()
    expect(push).toHaveBeenCalledWith(ROUTES.RESULT)
  })
})
