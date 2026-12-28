import { computed, ref } from 'vue'

import { defineStore } from 'pinia'

import { getDefinition } from '@/utils/definition'

// crypto.randomUUID() は HTTPS か localhost でしか使えないため、getRandomValues から UUID v4 を生成する
const createIdempotencyKey = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const itemKey = (groupId: string, questionId: number, itemId: number): string =>
  `${groupId}:${questionId}:${itemId}`

export const useAnswerStore = defineStore(
  'answer',
  () => {
    // ─── State ─────────────────────────────────────────────────────

    const userName = ref<string>('')
    /** TOP で選んだグループ。全員が回答するグループは含まない */
    const selectedGroupIds = ref<string[]>([])
    /** チェックした項目と評価。評価が未選択の場合は null */
    const checkedItems = ref<Record<string, number | null>>({})
    const version = ref<string>(getDefinition()?.version ?? '')
    const idempotencyKey = ref<string>(createIdempotencyKey())

    // ─── Getters ───────────────────────────────────────────────────

    const hasAnswers = computed<boolean>(() => Object.keys(checkedItems.value).length > 0)

    // ─── Actions ───────────────────────────────────────────────────

    const renewIdempotencyKey = (): void => {
      idempotencyKey.value = createIdempotencyKey()
    }

    const setUserName = (name: string): void => {
      userName.value = name
    }

    const keepItems = (keep: (key: string) => boolean): void => {
      checkedItems.value = Object.fromEntries(
        Object.entries(checkedItems.value).filter(([key]) => keep(key)),
      )
    }

    const setGroupSelected = (groupId: string, selected: boolean): void => {
      const others = selectedGroupIds.value.filter((id) => id !== groupId)
      selectedGroupIds.value = selected ? [...others, groupId] : others
      if (!selected) {
        keepItems((key) => !key.startsWith(`${groupId}:`))
      }
      renewIdempotencyKey()
    }

    const setItemChecked = (key: string, checked: boolean): void => {
      if (checked) {
        checkedItems.value = { ...checkedItems.value, [key]: checkedItems.value[key] ?? null }
      } else {
        keepItems((k) => k !== key)
      }
      renewIdempotencyKey()
    }

    const setItemValue = (key: string, value: number): void => {
      const levelCount = getDefinition()?.display.scale.levels.length ?? 0
      const inRange = Number.isInteger(value) && value >= 1 && value <= levelCount
      if (!inRange || !(key in checkedItems.value)) return
      checkedItems.value = { ...checkedItems.value, [key]: value }
      renewIdempotencyKey()
    }

    const resetAll = (): void => {
      userName.value = ''
      selectedGroupIds.value = []
      checkedItems.value = {}
      version.value = getDefinition()?.version ?? ''
      renewIdempotencyKey()
    }

    return {
      userName,
      selectedGroupIds,
      checkedItems,
      version,
      idempotencyKey,
      hasAnswers,
      renewIdempotencyKey,
      setUserName,
      setGroupSelected,
      setItemChecked,
      setItemValue,
      resetAll,
    }
  },
  { persist: true },
)
