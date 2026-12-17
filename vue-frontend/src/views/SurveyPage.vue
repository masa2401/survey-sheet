<script setup lang="ts">
import { computed, nextTick } from 'vue'

import { Check } from '@lucide/vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import QuestionSection from '@/components/QuestionSection.vue'
import ScaleGuide from '@/components/ScaleGuide.vue'
import SurveyIcon from '@/components/SurveyIcon.vue'
import ValidationAlert from '@/components/ValidationAlert.vue'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { useValidation } from '@/composables/useValidation'
import { useAnswerStore } from '@/stores/useAnswerStore'
import type { Group } from '@/types'
import { getDefinition } from '@/utils/definition'
import { getScrollBehavior } from '@/utils/motion'

const store = useAnswerStore()
const t = useTexts()
const { goToResult } = useNavigation()

// 読み込みに失敗したときは App.vue が失敗の画面を出すので、この画面では定義がある
const definition = getDefinition()!

/** 全員が回答するグループと、TOP で選んだグループ。並びは定義の順 */
const visibleGroups = computed<Group[]>(() =>
  definition.survey.groups.filter(
    (group) => !group.selectable || store.selectedGroupIds.includes(group.id),
  ),
)

const { validationErrors, validate, isSubmitDisabled, hasAttemptedSubmit, getInvalidItemIds } =
  useValidation(visibleGroups)

const noAnswersError = computed(() => hasAttemptedSubmit.value && !store.hasAnswers)

// ─── イベントハンドラ ────────────────────────────────────────────────────────

const focusAndScrollTo = async (id: string): Promise<void> => {
  await nextTick()
  const target = document.getElementById(id)
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ behavior: getScrollBehavior(), block: 'center' })
}

const handleSubmit = async (): Promise<void> => {
  const isValid = validate()

  if (!store.hasAnswers) {
    await focusAndScrollTo('no-answers-message')
    return
  }

  if (!isValid) {
    await focusAndScrollTo('error-message')
    return
  }
  goToResult()
}
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
    <Card>
      <CardContent class="space-y-4">
        <p class="flex items-start justify-center gap-2 text-center leading-relaxed">
          <Check
            class="mt-1.25 size-4 shrink-0"
            aria-hidden="true"
          />
          {{ t.survey.guide }}
        </p>
        <ScaleGuide />
      </CardContent>
    </Card>

    <section
      v-for="group in visibleGroups"
      :key="group.id"
      class="mt-8 space-y-6"
    >
      <Card>
        <CardHeader>
          <div class="flex items-center justify-center gap-2">
            <SurveyIcon
              :url="definition.icons.groups[group.id] ?? null"
              class="size-8"
            />
            <h2 class="text-xl font-bold sm:text-2xl">{{ group.label }}</h2>
          </div>
        </CardHeader>
        <CardContent class="space-y-8">
          <QuestionSection
            v-for="(question, index) in group.questions"
            :key="question.id"
            :group-id="group.id"
            :question="question"
            :question-number="index + 1"
            :invalid-item-ids="getInvalidItemIds(group.id, question.id)"
          />
        </CardContent>
      </Card>
    </section>

    <!-- バリデーションエラー表示 -->
    <ValidationAlert :errors="validationErrors">
      <template #description>
        <p>{{ t.survey.levelRequiredDescription }}</p>
      </template>
    </ValidationAlert>

    <!-- 回答0件エラー表示 -->
    <ValidationAlert
      :errors="[]"
      :show="noAnswersError"
      message-id="no-answers-message"
    >
      <template #description>
        <p>{{ t.survey.noAnswers }}</p>
      </template>
    </ValidationAlert>

    <div class="mt-10 flex flex-col items-center gap-4">
      <p
        v-if="isSubmitDisabled"
        data-slot="submit-hint"
        class="animate-pulse text-center text-sm font-bold text-destructive"
      >
        <font-awesome-icon
          icon="fa-solid fa-triangle-exclamation"
          shake
        />
        {{ t.survey.submitHint }}
      </p>
      <AnimatedIconButton
        icon="fa-solid fa-arrow-right"
        :label="t.survey.next"
        animation-type="bounce"
        :inactive="isSubmitDisabled"
        @click="handleSubmit"
      />
    </div>
  </div>
</template>
