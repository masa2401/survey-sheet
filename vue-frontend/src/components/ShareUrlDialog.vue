<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'

import BaseButton from '@/components/BaseButton.vue'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSuccessFeedback } from '@/composables/useSuccessFeedback'
import { useTexts } from '@/composables/useTexts'
import { copyFromInput } from '@/utils/shareUtils'

interface Props {
  url: string
}

const { url } = defineProps<Props>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>()

const t = useTexts()
const input = useTemplateRef<HTMLInputElement>('input')
const copyButton = useTemplateRef<InstanceType<typeof BaseButton>>('copyButton')
const { success: copied, trigger: showCopied } = useSuccessFeedback(() => {})
const copyFailed = ref<boolean>(false)

watch(open, () => {
  copyFailed.value = false
})

const handleCopy = async (): Promise<void> => {
  copyFailed.value = !(await copyFromInput(input.value!))
  if (copyFailed.value) {
    input.value?.select()
    return
  }
  showCopied()
}

// 既定では URL の入力欄にフォーカスが移るため、次に押すコピーボタンへ移す
const focusCopyButton = (event: Event): void => {
  event.preventDefault()
  copyButton.value?.$el.focus()
}
</script>

<template>
  <Dialog v-model:open="open">
    <!-- 説明文を表示しないため、存在しない要素を参照する aria-describedby を外す -->
    <DialogContent
      :show-close-button="false"
      :aria-describedby="undefined"
      @open-auto-focus="focusCopyButton"
      @close-auto-focus="emit('closeAutoFocus', $event)"
    >
      <DialogHeader class="justify-self-center text-left">
        <DialogTitle>{{ t.shareUrlDialog.title }}</DialogTitle>
      </DialogHeader>
      <div class="flex min-w-0 gap-2">
        <input
          ref="input"
          type="text"
          readonly
          :value="url"
          :aria-label="t.shareUrlDialog.url"
          class="h-10 min-w-0 flex-1 rounded-md border border-input bg-field px-3 text-base focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          @focus="input?.select()"
        />
        <BaseButton
          ref="copyButton"
          size="lg"
          @click="handleCopy"
        >
          <font-awesome-icon :icon="copied ? 'fa-solid fa-check' : 'fa-regular fa-copy'" />
          <span aria-live="polite">{{
            copied ? t.shareUrlDialog.copied : t.shareUrlDialog.copy
          }}</span>
        </BaseButton>
      </div>
      <p
        v-if="copyFailed"
        role="alert"
        class="text-sm text-destructive"
      >
        {{ t.shareUrlDialog.copyFailed }}
      </p>
      <DialogFooter class="sm:justify-center">
        <DialogClose as-child>
          <BaseButton variant="outline">{{ t.shareUrlDialog.close }}</BaseButton>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
