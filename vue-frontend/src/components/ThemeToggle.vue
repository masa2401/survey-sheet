<script setup lang="ts">
import BaseButton from '@/components/BaseButton.vue'
import { useTexts } from '@/composables/useTexts'
import { useTheme } from '@/composables/useTheme'

const { isDark, toggleTheme } = useTheme()
const t = useTexts()
</script>

<template>
  <BaseButton
    variant="outline"
    size="icon"
    :aria-label="isDark ? t.themeToggle.toLight : t.themeToggle.toDark"
    :aria-pressed="isDark"
    class="print:hidden"
    @click="toggleTheme"
  >
    <font-awesome-icon
      :icon="isDark ? 'fa-solid fa-moon' : 'fa-solid fa-sun'"
      class="text-xl"
    />
  </BaseButton>
</template>
