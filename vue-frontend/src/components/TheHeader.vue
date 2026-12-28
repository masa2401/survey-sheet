<script setup lang="ts">
import { useRoute } from 'vue-router'

import SurveyIcon from '@/components/SurveyIcon.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { ROUTES } from '@/router/routes'
import { getDefinition } from '@/utils/definition'

const route = useRoute()
const { visitTop } = useNavigation()
const t = useTexts()
const definition = getDefinition()
const appName = definition?.display.appName
const appIcon = definition?.icons.app ?? null

const handleTitleClick = () => {
  if (route.path !== ROUTES.TOP) {
    visitTop()
  }
}
</script>

<template>
  <header class="border-b print:hidden">
    <div
      class="mx-auto flex w-full max-w-5xl items-center justify-center gap-2 px-4 py-4 sm:gap-3 sm:px-6 sm:py-5"
    >
      <!-- タイトルを中央に配置するため、右端の ThemeToggle と同じ幅の余白を置く -->
      <div
        class="size-9 shrink-0"
        aria-hidden="true"
      />
      <h1 class="flex min-w-0">
        <button
          v-if="appName"
          type="button"
          class="inline-flex items-center gap-2 rounded-md text-lg font-bold text-foreground transition-opacity hover:opacity-80 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none sm:text-xl"
          :aria-label="
            route.path !== ROUTES.TOP ? t.header.backToTop(appName) : t.header.onTop(appName)
          "
          @click="handleTitleClick"
        >
          <SurveyIcon
            :url="appIcon"
            class="size-5 sm:size-6"
          />
          <span class="truncate">{{ appName }}</span>
        </button>
        <!-- 定義の読み込みに失敗した場合は、どのページに遷移してもエラー画面のままなので、ボタンにしない -->
        <span
          v-else
          class="inline-flex items-center gap-2 text-lg font-bold text-foreground sm:text-xl"
        >
          <span class="truncate">{{ t.header.appName }}</span>
        </span>
      </h1>
      <ThemeToggle />
    </div>
  </header>
</template>
