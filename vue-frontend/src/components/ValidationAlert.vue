<script setup lang="ts">
import { computed } from 'vue'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useTexts } from '@/composables/useTexts'
import type { ValidationError } from '@/types'

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  errors: ValidationError[]
  messageId?: string
  show?: boolean
}

const { errors, messageId = 'error-message', show = undefined } = defineProps<Props>()

const t = useTexts()

const isVisible = computed(() => show ?? errors.length > 0)

// ─── 内部型 ──────────────────────────────────────────────────────────────────

/** グループ × 設問 でまとめたエラーを表す型 */
interface GroupedError extends ValidationError {
  count: number
}

// ─── ロジック ────────────────────────────────────────────────────────────────

const groupedErrors = computed<GroupedError[]>(() => {
  const groups: Record<string, GroupedError> = {}

  errors.forEach((error) => {
    const key = `${error.groupLabel}|${error.questionTitle ?? ''}`
    if (!groups[key]) {
      groups[key] = {
        groupLabel: error.groupLabel,
        questionTitle: error.questionTitle,
        count: 0,
      }
    }
    groups[key].count++
  })

  return Object.values(groups)
})
</script>

<template>
  <transition
    enter-active-class="transition-opacity duration-200 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-150 ease-in"
    leave-to-class="opacity-0"
  >
    <Alert
      v-if="isVisible"
      :id="messageId"
      variant="destructive"
      class="mx-auto mt-8 flex w-fit animate-shake flex-col items-stretch"
      role="alert"
      aria-live="assertive"
      tabindex="-1"
    >
      <div class="flex items-center justify-center gap-2">
        <font-awesome-icon
          icon="fa-solid fa-triangle-exclamation"
          class="text-lg"
        />
        <AlertTitle class="text-lg font-bold">{{ t.validationAlert.title }}</AlertTitle>
      </div>
      <AlertDescription>
        <slot name="description"></slot>
        <ul class="mt-2 flex list-none flex-col gap-1">
          <li
            v-for="(group, index) in groupedErrors"
            :key="index"
            class="flex items-start gap-2"
          >
            <font-awesome-icon
              icon="fa-solid fa-circle-exclamation"
              class="mt-0.5 shrink-0 text-sm"
            />
            <span class="flex flex-col">
              <span class="flex flex-wrap items-center gap-1">
                <strong class="font-bold">{{ group.groupLabel }}</strong>
                <span class="text-sm font-bold">{{ t.validationAlert.count(group.count) }}</span>
              </span>
              <span
                v-if="group.questionTitle"
                class="text-sm leading-snug opacity-80"
                >{{ group.questionTitle }}</span
              >
            </span>
          </li>
        </ul>
      </AlertDescription>
    </Alert>
  </transition>
</template>
