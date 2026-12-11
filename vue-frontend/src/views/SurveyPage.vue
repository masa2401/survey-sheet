<script setup lang="ts">
import { computed, nextTick } from 'vue'

import { Check } from '@lucide/vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import ScaleGuide from '@/components/ScaleGuide.vue'
import QuestionSection from '@/components/QuestionSection.vue'
import ValidationAlert from '@/components/ValidationAlert.vue'
import { resolveCategoryIcon } from '@/components/icons/categoryIcons'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useNavigation } from '@/composables/useNavigation'
import { useMergedSurvey } from '@/composables/useMergedSurvey'
import { useValidation } from '@/composables/useValidation'
import { useAnswerStore } from '@/stores/useAnswerStore'
import type { StarLevel } from '@/types'
import { getScrollBehavior } from '@/utils/motion'

const store = useAnswerStore()
const { goToResult } = useNavigation()

const { mergedCategories } = useMergedSurvey()
const { validationErrors, validate, isSubmitDisabled, hasAttemptedSubmit, flaggedAnswerIdsOf } =
  useValidation(mergedCategories)

const noAnswersError = computed(() => hasAttemptedSubmit.value && !store.hasAnswers)

// ─── イベントハンドラ ────────────────────────────────────────────────────────

const handleAnswerUpdate = (
  categoryId: number,
  questionId: number,
  answerId: number,
  patch: { isChecked?: boolean; value?: StarLevel },
): void => {
  store.setAnswerSelection(categoryId, questionId, answerId, patch)
}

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
          以下の質問で該当する項目を選択後、習熟度を5段階で選択してください。
        </p>
        <ScaleGuide />
      </CardContent>
    </Card>

    <template
      v-for="category in mergedCategories"
      :key="category.id"
    >
      <section
        v-if="category.isChecked"
        class="mt-8 space-y-6"
      >
        <Card>
          <CardHeader>
            <div class="flex items-center justify-center gap-2">
              <component
                :is="resolveCategoryIcon(category.key)"
                class="size-8 shrink-0"
                aria-hidden="true"
              />
              <h2 class="text-xl font-bold sm:text-2xl">{{ category.label }}</h2>
            </div>
          </CardHeader>
          <CardContent class="space-y-8">
            <QuestionSection
              v-for="(question, index) in category.questions"
              :key="question.id"
              :question="question"
              :question-number="index + 1"
              :flagged-answer-ids="flaggedAnswerIdsOf(category.id, question.id)"
              @update:answer="
                handleAnswerUpdate(category.id, question.id, $event.answerId, $event.patch)
              "
            />
          </CardContent>
        </Card>
      </section>
    </template>

    <!-- バリデーションエラー表示 -->
    <ValidationAlert :errors="validationErrors">
      <template #description>
        <p>チェックを入れた項目には、習熟度の選択が必須です。</p>
      </template>
    </ValidationAlert>

    <!-- 回答0件エラー表示 -->
    <ValidationAlert
      :errors="[]"
      :show="noAnswersError"
      message-id="no-answers-message"
    >
      <template #description>
        <p>1つ以上の項目に回答してから次へ進んでください</p>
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
        すべてのチェック項目に習熟度を選択してください
      </p>
      <AnimatedIconButton
        icon="fa-solid fa-arrow-right"
        label="次へ進む"
        animation-type="bounce"
        :inactive="isSubmitDisabled"
        @click="handleSubmit"
      />
    </div>
  </div>
</template>
