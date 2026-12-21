<script setup lang="ts">
import { useTexts } from '@/composables/useTexts'
import { getDefinition } from '@/utils/definition'
import { toStars } from '@/utils/stars'

const t = useTexts()
const levels = getDefinition()!.display.scale.levels
</script>

<template>
  <ul
    class="mx-auto grid w-fit gap-1 text-sm text-muted-foreground md:grid-flow-col md:grid-rows-3 md:gap-x-8 print:grid-flow-col print:grid-rows-3 print:gap-x-8"
  >
    <li
      v-for="(description, index) in levels"
      :key="index"
    >
      {{ t.scaleGuide.level(toStars(index + 1, levels.length), description) }}
    </li>
  </ul>
</template>
