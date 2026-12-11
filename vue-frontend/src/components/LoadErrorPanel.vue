<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import ErrorPanel from '@/components/ErrorPanel.vue'
import { useTexts } from '@/composables/useTexts'

const t = useTexts()

const reload = () => location.reload()
</script>

<template>
  <ErrorPanel
    data-pdf-error
    :title="t.loadError.title"
  >
    <template #icon>
      <TriangleAlert
        class="size-12"
        aria-hidden="true"
      />
    </template>
    <template #message>{{ t.loadError.message }}</template>
    <template #actions>
      <AnimatedIconButton
        icon="fa-solid fa-rotate-right"
        :label="t.loadError.reload"
        animation-type="spin"
        @click="reload"
      />
    </template>
  </ErrorPanel>
</template>
