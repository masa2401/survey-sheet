<script setup lang="ts">
import { computed } from 'vue'

import { Progress } from '@/components/ui/progress'
import type { PdfState } from '@/composables/usePdfStatus'
import { useTexts } from '@/composables/useTexts'

import ShareMenuItem from './ShareMenuItem.vue'

interface Props {
  state: PdfState
  progress: number
}

const { state, progress } = defineProps<Props>()

const emit = defineEmits<{ click: [] }>()

const t = useTexts()

const icon = computed<string>(() => {
  if (state === 'idle') return 'fa-solid fa-file-pdf'
  if (state === 'ready') return 'fa-solid fa-check'
  if (state === 'error') return 'fa-solid fa-triangle-exclamation'
  return 'fa-solid fa-spinner'
})

const text = computed<string>(() => {
  if (state === 'idle') return t.pdfButton.save
  if (state === 'ready') return t.common.downloaded
  if (state === 'error') return t.pdfButton.failed
  if (state === 'slow') return t.pdfButton.slow
  return t.pdfButton.generating
})

const feedback = computed<'success' | 'error' | undefined>(() => {
  if (state === 'ready') return 'success'
  if (state === 'error') return 'error'
  return undefined
})

const isBusy = computed<boolean>(() => state === 'generating' || state === 'slow')
</script>

<template>
  <ShareMenuItem
    :icon="icon"
    :text="text"
    :feedback="feedback"
    :spin="isBusy"
    :disabled="isBusy"
    :close-on-select="false"
    @click="emit('click')"
  >
    <Progress
      v-if="isBusy"
      :model-value="progress"
      class="h-1.5"
      :aria-label="t.pdfButton.progress"
    />
  </ShareMenuItem>
</template>
