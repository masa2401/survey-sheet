<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useNameGate } from '@/composables/useNameGate'
import { usePdfStatus } from '@/composables/usePdfStatus'
import { useSheetSave } from '@/composables/useSheetSave'
import { useTexts } from '@/composables/useTexts'
import { startDownload } from '@/utils/download'

import CsvButton from './CsvButton.vue'
import PdfButton from './PdfButton.vue'
import ShareMenuItem from './ShareMenuItem.vue'
import ShareUrlButton from './ShareUrlButton.vue'
import ShareUrlDialog from './ShareUrlDialog.vue'

const emit = defineEmits<{
  /** シートを保存する直前 */
  save: []
  saved: []
}>()

const t = useTexts()
const { hasName, focusInput } = useNameGate()

const isMenuOpen = ref<boolean>(false)
const closeMenu = (): void => {
  isMenuOpen.value = false
}

const save = useSheetSave({ onSave: () => emit('save'), onSaved: () => emit('saved') })

const {
  state: pdfState,
  progress: pdfProgress,
  request: requestPdf,
} = usePdfStatus(save, startDownload)

// CSV と同様に、「ダウンロード完了」の表示が終わったらメニューを閉じる
watch(pdfState, (_, previous) => {
  if (previous === 'ready') closeMenu()
})

const shareUrl = ref<string>('')
const isUrlOpen = ref<boolean>(false)

const showUrl = (url: string): void => {
  closeMenu()
  shareUrl.value = url
  isUrlOpen.value = true
}

const trigger = useTemplateRef<InstanceType<typeof AnimatedIconButton>>('trigger')

// 既定ではメニューの項目にフォーカスが戻るが、項目はメニューとともに消えているため、フォーカスがページの先頭に移ってしまう
const focusTrigger = (event: Event): void => {
  event.preventDefault()
  trigger.value?.$el.focus()
}

const handlePrint = (): void => {
  window.print()
}
</script>

<template>
  <DropdownMenu
    v-if="hasName"
    v-model:open="isMenuOpen"
    :modal="false"
  >
    <DropdownMenuTrigger as-child>
      <AnimatedIconButton
        ref="trigger"
        animation-type="bounce"
        icon="fa-solid fa-arrow-up-right-from-square"
        :label="t.shareMenu.open"
        variant="secondary"
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="center"
      side="top"
      :side-offset="8"
      class="min-w-50 print:hidden"
    >
      <ShareMenuItem
        icon="fa-solid fa-print"
        :text="t.shareMenu.print"
        @click="handlePrint"
      />
      <CsvButton
        :save="save"
        @done="closeMenu"
      />
      <ShareUrlButton
        :save="save"
        @shared="showUrl"
      />
      <PdfButton
        :state="pdfState"
        :progress="pdfProgress"
        @click="requestPdf"
      />
    </DropdownMenuContent>
  </DropdownMenu>

  <Tooltip v-else>
    <TooltipTrigger as-child>
      <AnimatedIconButton
        animation-type="bounce"
        icon="fa-solid fa-arrow-up-right-from-square"
        :label="t.shareMenu.open"
        variant="secondary"
        inactive
        @click="focusInput"
      />
    </TooltipTrigger>
    <TooltipContent>{{ t.shareMenu.nameRequiredHint }}</TooltipContent>
  </Tooltip>

  <ShareUrlDialog
    v-model:open="isUrlOpen"
    :url="shareUrl"
    @close-auto-focus="focusTrigger"
  />
</template>
