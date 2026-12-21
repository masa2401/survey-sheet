import { useRouter } from 'vue-router'

import { ROUTES } from '@/router/routes'

export function useNavigation() {
  const router = useRouter()

  const visitTop = () => router.push(ROUTES.TOP)
  const visitSurvey = () => router.push(ROUTES.SURVEY)
  const visitResult = () => router.push(ROUTES.RESULT)

  return { visitTop, visitSurvey, visitResult }
}
