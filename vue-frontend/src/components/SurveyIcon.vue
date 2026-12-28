<script setup lang="ts">
interface Props {
  url: string | null
}

const { url } = defineProps<Props>()
</script>

<template>
  <!-- 背景色で描画するため、ブラウザの印刷設定で「背景のグラフィック」が無効でも消えないよう print-color-adjust を指定する -->
  <span
    v-if="url"
    data-slot="survey-icon"
    class="inline-block shrink-0 bg-current mask-(--icon) mask-contain mask-center mask-no-repeat [print-color-adjust:exact]"
    :style="{ '--icon': `url(${url})` }"
    aria-hidden="true"
  />
</template>
