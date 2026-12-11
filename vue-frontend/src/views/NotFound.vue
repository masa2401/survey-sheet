<script setup lang="ts">
import { Search } from '@lucide/vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import ErrorPanel from '@/components/ErrorPanel.vue'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'

const { goToTop } = useNavigation()
const t = useTexts()
</script>

<template>
  <ErrorPanel :title="t.notFound.title">
    <template #icon>
      <Search
        class="size-12"
        aria-hidden="true"
      />
    </template>
    <template #lead>
      <p class="mb-2 text-5xl font-extrabold text-muted-foreground">404</p>
    </template>
    <template #message>
      <template
        v-for="(line, index) in t.notFound.messageLines"
        :key="index"
      >
        <br v-if="index > 0" />{{ line }}
      </template>
    </template>
    <template #actions>
      <AnimatedIconButton
        icon="fa-regular fa-house"
        :label="t.common.backToTop"
        animation-type="bounce"
        @click="goToTop"
      />
    </template>
  </ErrorPanel>
</template>
