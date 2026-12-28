<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { useAnswerStore } from '@/stores/useAnswerStore'

const store = useAnswerStore()
const t = useTexts()
const { visitTop } = useNavigation()

const isConfirmOpen = ref<boolean>(false)

const trigger = useTemplateRef<InstanceType<typeof AnimatedIconButton>>('trigger')

// 既定ではメニューの項目にフォーカスが戻るが、項目はメニューとともに消えているため、フォーカスがページの先頭に移ってしまう
const focusTrigger = (event: Event): void => {
  event.preventDefault()
  trigger.value?.$el.focus()
}

const restart = (): void => {
  store.resetAll()
  visitTop()
}
</script>

<template>
  <DropdownMenu :modal="false">
    <DropdownMenuTrigger as-child>
      <AnimatedIconButton
        ref="trigger"
        icon="fa-regular fa-house"
        :label="t.common.backToTop"
        animation-type="beat"
        variant="secondary"
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="center"
      side="top"
      :side-offset="8"
      class="min-w-50 print:hidden"
    >
      <DropdownMenuItem
        class="px-3 py-2 text-base font-bold"
        @select="visitTop"
      >
        <font-awesome-icon icon="fa-solid fa-arrow-left" />
        {{ t.returnMenu.keep }}
      </DropdownMenuItem>
      <DropdownMenuItem
        class="px-3 py-2 text-base font-bold"
        @select="isConfirmOpen = true"
      >
        <font-awesome-icon icon="fa-solid fa-rotate-right" />
        {{ t.returnMenu.restart }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>

  <AlertDialog v-model:open="isConfirmOpen">
    <AlertDialogContent @close-auto-focus="focusTrigger">
      <AlertDialogHeader class="justify-self-center text-left">
        <AlertDialogTitle>{{ t.returnMenu.confirmTitle }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t.returnMenu.confirmMessage }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter class="flex-col sm:justify-center">
        <AlertDialogAction @click="restart">{{ t.returnMenu.restart }}</AlertDialogAction>
        <AlertDialogCancel>{{ t.returnMenu.cancel }}</AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
