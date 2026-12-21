import {
  type NavigationGuard,
  type RouteLocationNormalized,
  createRouter,
  createWebHashHistory,
} from 'vue-router'

import { useAnswerStore } from '@/stores/useAnswerStore'
import { getDefinition } from '@/utils/definition'
import { getIdFromQuery } from '@/utils/shareUtils'
import { wasReset } from '@/utils/versionCheck'
import TopPage from '@/views/TopPage.vue'

import { ROUTES } from './routes'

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
      meta: { requiresGroups: true },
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
const isSharedView = (to: RouteLocationNormalized): boolean => Boolean(getIdFromQuery(to.query))

// 読み込みに失敗したときは、どの URL でも失敗の画面を出すので、どのガードも URL を変えない

/** 版が変わって回答を初期値に戻したときは、入力を TOP からやり直させる。共有ビューは自分の回答を使わないので除く */
export const versionResetGuard: NavigationGuard = (to, _from, next) => {
  if (getDefinition() && wasReset() && to.path !== ROUTES.TOP && !isSharedView(to)) {
    next(ROUTES.TOP)
    return
  }
  next()
}

/** 回答ページは、表示するグループ（全員が回答するグループと、選んだグループ）が無ければ TOP へ移す */
export const visibleGroupsGuard: NavigationGuard = (to, _from, next) => {
  const definition = getDefinition()
  if (definition && to.meta.requiresGroups) {
    const { selectedGroupIds } = useAnswerStore()
    const hasVisibleGroup = definition.survey.groups.some(
      (group) => !group.selectable || selectedGroupIds.includes(group.id),
    )
    if (!hasVisibleGroup) {
      next(ROUTES.TOP)
      return
    }
  }
  next()
}

/** 結果ページは、評価まで済んだ項目が1つも無ければ TOP へ移す */
export const requiresAnswersGuard: NavigationGuard = (to, _from, next) => {
  if (!getDefinition()) {
    next()
    return
  }
  if (to.meta.requiresAnswers) {
    if (isSharedView(to)) {
      next()
      return
    }
    const { checkedItems } = useAnswerStore()
    if (!Object.values(checkedItems).some((value) => value !== null)) {
      next(ROUTES.TOP)
      return
    }
  }
  next()
}
router.beforeEach(versionResetGuard)
router.beforeEach(visibleGroupsGuard)
router.beforeEach(requiresAnswersGuard)

export default router
