<script setup lang="ts">
import { useRoute } from 'vue-router'

import { SquarePen } from '@lucide/vue'

import ThemeToggle from '@/components/ThemeToggle.vue'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { ROUTES } from '@/utils/constants'
import { getDefinition } from '@/utils/definition'

const route = useRoute()
const { goToTop } = useNavigation()
const t = useTexts()
const appName = getDefinition()?.display.appName

const handleTitleClick = () => {
  if (route.path !== ROUTES.TOP) {
    goToTop()
  }
}
</script>

<template>
  <header class="border-b print:hidden">
    <div
      class="mx-auto flex w-full max-w-5xl items-center justify-center gap-2 px-4 py-4 sm:gap-3 sm:px-6 sm:py-5"
    >
      <!-- 右端の ThemeToggle と同じ幅の空き。タイトルを中央に置くため -->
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
          <SquarePen
            class="size-5 shrink-0 sm:size-6"
            aria-hidden="true"
          />
          <span class="truncate">{{ appName }}</span>
        </button>
        <!-- 読み込みに失敗したときは、どこへ移っても失敗の画面のままなので、押せる形にしない -->
        <span
          v-else
          class="inline-flex items-center gap-2 text-lg font-bold text-foreground sm:text-xl"
        >
          <SquarePen
            class="size-5 shrink-0 sm:size-6"
            aria-hidden="true"
          />
          <span class="truncate">{{ t.header.appName }}</span>
        </span>
      </h1>
      <ThemeToggle />
    </div>
  </header>
</template>
