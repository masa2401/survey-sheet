<script setup lang="ts">
interface Props {
  url: string | null
}

const { url } = defineProps<Props>()
</script>

<template>
  <!-- 背景色で塗るので、ブラウザの印刷で「背景のグラフィック」を外していても消えないよう print-color-adjust を付ける -->
  <span
    v-if="url"
    data-slot="survey-icon"
    class="inline-block shrink-0 bg-current mask-(--icon) mask-contain mask-center mask-no-repeat [print-color-adjust:exact]"
    :style="{ '--icon': `url(${url})` }"
    aria-hidden="true"
  />
</template>
