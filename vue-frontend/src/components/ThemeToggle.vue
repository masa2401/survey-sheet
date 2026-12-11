<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'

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
    <Moon
      v-if="isDark"
      class="size-5"
    />
    <Sun
      v-else
      class="size-5"
    />
  </BaseButton>
</template>
