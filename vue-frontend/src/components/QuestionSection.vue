<script setup lang="ts">
import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import type { Question } from '@/types'

import AnswerItem from './AnswerItem.vue'

interface Props {
  groupId: string
  question: Question
  questionNumber: number
  /** 送信時にエラーになった項目の番号 */
  invalidItemIds?: number[]
}

const { groupId, question, questionNumber, invalidItemIds = [] } = defineProps<Props>()

const store = useAnswerStore()

const keyOf = (itemId: number): string => itemKey(groupId, question.id, itemId)
</script>

<template>
  <section>
    <h3 class="text-lg leading-relaxed font-bold">Q{{ questionNumber }}. {{ question.title }}</h3>
    <p class="text-sm text-muted-foreground">{{ question.prompt }}</p>
    <div class="mt-4 flex flex-col gap-4">
      <AnswerItem
        v-for="item in question.items"
        :key="item.id"
        :label="item.label"
        :checked="keyOf(item.id) in store.checkedItems"
        :value="store.checkedItems[keyOf(item.id)]"
        :invalid="invalidItemIds.includes(item.id) && store.checkedItems[keyOf(item.id)] === null"
        @update:checked="store.setItemChecked(keyOf(item.id), $event)"
        @update:value="store.setItemValue(keyOf(item.id), $event)"
      />
    </div>
  </section>
</template>
