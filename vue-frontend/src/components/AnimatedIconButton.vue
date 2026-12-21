<script setup lang="ts">
import BaseButton from '@/components/BaseButton.vue'

interface Props {
  icon: string
  label: string
  animationType?: 'beat' | 'bounce' | 'fade' | 'spin' | 'none'
  variant?: 'primary' | 'secondary'
  inactive?: boolean
}
const { variant = 'primary', inactive = false } = defineProps<Props>()
defineOptions({ inheritAttrs: false })
</script>

<template>
  <BaseButton
    v-bind="$attrs"
    size="lg"
    :variant="variant === 'primary' ? 'default' : 'outline'"
    :inactive="inactive"
    :class="['action-button', variant === 'primary' ? 'flex-row-reverse' : '']"
  >
    <span
      class="button-icon text-[1.1rem]"
      aria-hidden="true"
    >
      <font-awesome-icon
        :icon="icon"
        :beat="animationType === 'beat'"
        :bounce="animationType === 'bounce'"
        :fade="animationType === 'fade'"
        :spin="animationType === 'spin'"
      />
    </span>
    <span class="button-text">{{ label }}</span>
  </BaseButton>
</template>

<style scoped>
.button-icon :deep(svg) {
  animation-name: none;
}

.action-button:hover .button-icon :deep(svg.fa-beat) {
  animation-name: fa-beat;
}

.action-button:hover .button-icon :deep(svg.fa-bounce) {
  animation-name: fa-bounce;
}

.action-button:hover .button-icon :deep(svg.fa-fade) {
  animation-name: fa-fade;
}

.action-button:hover .button-icon :deep(svg.fa-spin) {
  animation-name: fa-spin;
}

.action-button[aria-disabled='true']:hover .button-icon :deep(svg) {
  animation-name: none;
}
</style>
