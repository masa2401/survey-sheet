import { type NavigationGuard, createRouter, createWebHashHistory } from 'vue-router'

import { useAnswerStore } from '@/stores/useAnswerStore'
import { ROUTES } from '@/utils/constants'
import { getDefinition } from '@/utils/definition'
import { getIdFromQuery, getSurveyStateFromQuery } from '@/utils/shareUtils'
import TopPage from '@/views/TopPage.vue'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: ROUTES.TOP,
      name: 'top',
      component: TopPage,
    },
    {
      path: ROUTES.SURVEY,
      name: 'survey',
      component: () => import('@/views/SurveyPage.vue'),
    },
    {
      path: ROUTES.RESULT,
      name: 'result',
      component: () => import('@/views/ResultPage.vue'),
      meta: { requiresAnswers: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'notFound',
      component: () => import('@/views/NotFound.vue'),
    },
  ],
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0 }
    }
  },
})

// ─── ナビゲーションガードの設定 ──────────────────────────────────────────
export const requiresAnswersGuard: NavigationGuard = (to, _from, next) => {
  // 読み込みに失敗したときは、どの URL でも失敗の画面を出すので、URL を変えない
  if (!getDefinition()) {
    next()
    return
  }
  if (to.meta.requiresAnswers) {
    if (getIdFromQuery(to.query) || getSurveyStateFromQuery(to.query)) {
      next()
      return
    }
    const store = useAnswerStore()
    if (!store.hasAnswers) {
      next(ROUTES.TOP)
      return
    }
  }
  next()
}
router.beforeEach(requiresAnswersGuard)

export default router
