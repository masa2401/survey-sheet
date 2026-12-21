import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/router/routes'

import { useNavigation } from './useNavigation'

const push = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

describe('useNavigation', () => {
  beforeEach(() => {
    push.mockClear()
  })

  it('visitTop: ROUTES.TOP へ遷移する', () => {
    const { visitTop } = useNavigation()
    visitTop()
    expect(push).toHaveBeenCalledWith(ROUTES.TOP)
  })

  it('visitSurvey: ROUTES.SURVEY へ遷移する', () => {
    const { visitSurvey } = useNavigation()
    visitSurvey()
    expect(push).toHaveBeenCalledWith(ROUTES.SURVEY)
  })

  it('visitResult: ROUTES.RESULT へ遷移する', () => {
    const { visitResult } = useNavigation()
    visitResult()
    expect(push).toHaveBeenCalledWith(ROUTES.RESULT)
  })
})
