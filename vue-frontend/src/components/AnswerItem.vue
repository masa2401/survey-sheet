<script setup lang="ts">
import { useId } from 'vue'

import { RadioGroupItem } from 'reka-ui'

import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup } from '@/components/ui/radio-group'
import { useTexts } from '@/composables/useTexts'
import { getDefinition } from '@/utils/definition'

interface Props {
  label: string
  checked: boolean
  value?: number | null
  /** 送信時にエラーになり、現在も評価が未選択かどうか */
  invalid?: boolean
}

const { label, checked, value = null, invalid = false } = defineProps<Props>()

const emit = defineEmits<{
  'update:checked': [checked: boolean]
  'update:value': [value: number]
}>()

const t = useTexts()
const levels = getDefinition()!.display.scale.levels
const checkboxId = useId()
</script>

<template>
  <div class="rounded-xl bg-muted ring-1 ring-border">
    <Label
      :for="checkboxId"
      class="flex-1 cursor-pointer items-center gap-2 p-4 text-base leading-relaxed font-normal"
    >
      <Checkbox
        :id="checkboxId"
        :model-value="checked"
        @update:model-value="emit('update:checked', $event === true)"
      />
      <span class="flex-1">{{ label }}</span>
    </Label>

    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="-translate-y-2.5 opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="-translate-y-2.5 opacity-0"
    >
      <div
        v-if="checked"
        class="-mt-1 px-4 pb-4"
      >
        <RadioGroup
          :model-value="value ?? undefined"
          class="flex flex-wrap gap-2"
          :aria-label="t.answerItem.levels(label)"
          @update:model-value="emit('update:value', Number($event))"
        >
          <RadioGroupItem
            v-for="(description, index) in levels"
            :key="index"
            :value="index + 1"
            :aria-label="t.answerItem.level(index + 1, description)"
            class="flex min-w-20 flex-1 cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-ring bg-field p-2 transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none data-[state=checked]:scale-105 data-[state=checked]:border-chip data-[state=checked]:bg-chip data-[state=checked]:text-chip-foreground"
          >
            <span class="text-xl font-bold">{{ index + 1 }}</span>
            <span class="text-xs">{{ '★'.repeat(index + 1) }}</span>
          </RadioGroupItem>
        </RadioGroup>
        <span
          v-if="invalid"
          class="mt-2 block animate-shake text-center text-sm font-bold text-destructive"
        >
          <font-awesome-icon icon="fa-solid fa-triangle-exclamation" />
          {{ t.answerItem.levelRequired }}
        </span>
      </div>
    </transition>
  </div>
</template>
