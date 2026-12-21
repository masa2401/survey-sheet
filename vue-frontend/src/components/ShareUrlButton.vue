<script setup lang="ts">
import { computed, ref } from 'vue'

import { useFailureFeedback } from '@/composables/useFailureFeedback'
import type { SaveSheet } from '@/composables/useSheetSave'
import { useTexts } from '@/composables/useTexts'
import { shareSheet } from '@/utils/api'

import ShareMenuItem from './ShareMenuItem.vue'

interface Props {
  save: SaveSheet
}

const { save } = defineProps<Props>()
const emit = defineEmits<{ shared: [url: string] }>()

const t = useTexts()
const isSaving = ref<boolean>(false)
const { failure, trigger: showFailure } = useFailureFeedback()

const handleClick = async (): Promise<void> => {
  isSaving.value = true
  const sheet = await save(shareSheet)
  isSaving.value = false
  if (!sheet) {
    showFailure()
    return
  }
  emit('shared', sheet.shareUrl)
}

const icon = computed<string>(() => {
  if (isSaving.value) return 'fa-solid fa-spinner'
  if (failure.value) return 'fa-solid fa-triangle-exclamation'
  return 'fa-solid fa-share-nodes'
})
const text = computed<string>(() => {
  if (isSaving.value) return t.common.saving
  if (failure.value) return t.common.saveFailed
  return t.shareMenu.url
})
</script>

<template>
  <ShareMenuItem
    :icon="icon"
    :text="text"
    :feedback="failure ? 'error' : undefined"
    :spin="isSaving"
    :disabled="isSaving"
    :close-on-select="false"
    @click="handleClick"
  />
</template>
