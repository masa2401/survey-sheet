<script setup lang="ts">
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
      <font-awesome-icon
        icon="fa-solid fa-triangle-exclamation"
        class="text-5xl"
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
