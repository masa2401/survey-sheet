<script setup lang="ts">
import { computed, ref } from 'vue'

import { useFailureFeedback } from '@/composables/useFailureFeedback'
import type { SaveSheet } from '@/composables/useSheetSave'
import { useSuccessFeedback } from '@/composables/useSuccessFeedback'
import { useTexts } from '@/composables/useTexts'
import { requestCsv } from '@/utils/api'
import { startDownload } from '@/utils/download'

import ShareMenuItem from './ShareMenuItem.vue'

interface Props {
  save: SaveSheet
}

const { save } = defineProps<Props>()
const emit = defineEmits<{ done: [] }>()

const t = useTexts()
const isSaving = ref<boolean>(false)
const { success, trigger: showSuccess } = useSuccessFeedback(() => emit('done'))
const { failure, trigger: showFailure } = useFailureFeedback()

const handleClick = async (): Promise<void> => {
  isSaving.value = true
  const sheet = await save(requestCsv)
  isSaving.value = false
  if (!sheet) {
    showFailure()
    return
  }
  startDownload(sheet.downloadUrl)
  showSuccess()
}

const icon = computed<string>(() => {
  if (isSaving.value) return 'fa-solid fa-spinner'
  if (success.value) return 'fa-solid fa-check'
  if (failure.value) return 'fa-solid fa-triangle-exclamation'
  return 'fa-solid fa-file-csv'
})
const text = computed<string>(() => {
  if (isSaving.value) return t.common.saving
  if (success.value) return t.common.downloaded
  if (failure.value) return t.common.saveFailed
  return t.shareMenu.csv
})
const feedback = computed<'success' | 'error' | undefined>(() => {
  if (success.value) return 'success'
  if (failure.value) return 'error'
  return undefined
})
</script>

<template>
  <ShareMenuItem
    :icon="icon"
    :text="text"
    :feedback="feedback"
    :spin="isSaving"
    :disabled="isSaving"
    :close-on-select="false"
    @click="handleClick"
  />
</template>
