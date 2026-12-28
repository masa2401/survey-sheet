<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import SurveyIcon from '@/components/SurveyIcon.vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { useAnswerStore } from '@/stores/useAnswerStore'
import { getDefinition } from '@/utils/definition'
import { clearReset, wasReset } from '@/utils/versionCheck'

const store = useAnswerStore()
const t = useTexts()
const { visitSurvey } = useNavigation()

// 定義の読み込みに失敗した場合は App.vue がエラー画面を表示するため、このページでは定義が必ず存在する
const definition = getDefinition()!
const { banner, heading } = definition.display.top
const selectableGroups = definition.survey.groups.filter((group) => group.selectable)
const hasAlwaysShownGroups = definition.survey.groups.some((group) => !group.selectable)

// バージョンが変わったことを伝えるメッセージは、1回だけ表示する
const showVersionReset = wasReset()
clearReset()

const isSelected = (groupId: string): boolean => store.selectedGroupIds.includes(groupId)

const toggle = (groupId: string, event: Event): void => {
  store.setGroupSelected(groupId, (event.target as HTMLInputElement).checked)
}

const canStart = computed<boolean>(() => hasAlwaysShownGroups || store.selectedGroupIds.length > 0)

const checkboxes = useTemplateRef<HTMLInputElement[]>('checkboxes')

// 開始できない状態で開始ボタンが押された場合は、最初のカードにフォーカスを移し、選ぶ場所を示す
const focusFirstCard = (): void => {
  // focusVisible は TypeScript の DOM の型定義にまだ無いため、引数の型にキャストして渡す
  checkboxes.value?.[0]?.focus({ focusVisible: true } as Parameters<HTMLElement['focus']>[0])
}
</script>

<template>
  <div
    class="mx-auto my-auto w-full max-w-5xl px-4 pt-10 pb-16 sm:px-6 lg:pt-14 [@media(min-height:900px)]:pb-40"
  >
    <Alert
      v-if="showVersionReset"
      role="status"
      class="mx-auto mb-8 w-fit"
    >
      <font-awesome-icon icon="fa-solid fa-circle-info" />
      <AlertDescription>{{ t.top.versionReset }}</AlertDescription>
    </Alert>

    <div
      v-if="banner"
      data-slot="top-banner"
      class="mx-auto mb-10 max-w-2xl space-y-2 text-center text-base leading-relaxed"
    >
      <p
        v-for="(paragraph, index) in banner"
        :key="index"
      >
        {{ paragraph }}
      </p>
    </div>

    <section v-if="selectableGroups.length > 0">
      <h2 class="flex items-start justify-center gap-2 text-center text-lg font-bold 2xl:text-xl">
        <font-awesome-icon
          icon="fa-solid fa-arrow-pointer"
          class="mt-1 shrink-0 text-xl"
        />
        {{ heading }}
      </h2>

      <div
        data-slot="group-cards"
        class="mt-8 grid gap-4 sm:grid-cols-2 2xl:gap-6"
      >
        <label
          v-for="group in selectableGroups"
          :key="group.id"
          data-slot="group-card"
          class="group relative flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-input bg-card px-6 pt-6 pb-8 text-center shadow-sm transition-colors hover:border-ring has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 2xl:gap-4 2xl:px-8 2xl:pt-8 2xl:pb-10"
        >
          <input
            ref="checkboxes"
            type="checkbox"
            class="sr-only"
            :checked="isSelected(group.id)"
            :aria-describedby="group.description ? `${group.id}-desc` : undefined"
            :aria-label="group.label"
            @change="toggle(group.id, $event)"
          />
          <SurveyIcon
            :url="definition.icons.groups[group.id] ?? null"
            class="size-14 2xl:size-16"
          />
          <h3
            data-slot="group-card-title"
            class="text-lg font-bold 2xl:text-xl"
          >
            {{ group.label }}
          </h3>
          <p
            v-if="group.description"
            :id="`${group.id}-desc`"
            data-slot="group-card-description"
            class="text-sm leading-relaxed text-muted-foreground group-has-checked:text-primary-foreground 2xl:text-base"
          >
            {{ group.description }}
          </p>
          <span
            v-if="isSelected(group.id)"
            class="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-card text-primary shadow-sm 2xl:top-6 2xl:right-6"
            aria-hidden="true"
          >
            <font-awesome-icon
              icon="fa-solid fa-check"
              class="animate-check-pop text-2xl"
            />
          </span>
        </label>
      </div>

      <p
        v-if="hasAlwaysShownGroups"
        class="mt-6 flex items-start justify-center gap-2 text-sm text-muted-foreground 2xl:text-base"
      >
        <font-awesome-icon
          icon="fa-solid fa-lightbulb"
          class="mt-0.5 shrink-0 text-base"
        />
        {{ t.top.noSelectionHint }}
      </p>
    </section>

    <div class="mt-10 flex justify-center 2xl:mt-12">
      <AnimatedIconButton
        v-if="canStart"
        icon="fa-solid fa-arrow-right"
        :label="t.top.start"
        animation-type="bounce"
        @click="visitSurvey"
      />
      <Tooltip v-else>
        <TooltipTrigger as-child>
          <AnimatedIconButton
            icon="fa-solid fa-arrow-right"
            :label="t.top.start"
            animation-type="bounce"
            inactive
            @click="focusFirstCard"
          />
        </TooltipTrigger>
        <TooltipContent>{{ t.top.startDisabledHint }}</TooltipContent>
      </Tooltip>
    </div>
  </div>
</template>
