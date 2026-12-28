import { computed, ref, watch } from 'vue'

import { useTimeoutFn } from '@vueuse/core'

export type NameCommitPhase = 'inputting' | 'confirming' | 'editable' | 'locked'

export interface UseNameCommitOptions {
  confirmDelayMs?: number
  editableWindowMs?: number
  onCommit: (name: string) => void
}

export const useNameCommit = (initialName: string, options: UseNameCommitOptions) => {
  const { confirmDelayMs = 2000, editableWindowMs = 10000, onCommit } = options

  const phase = ref<NameCommitPhase>(initialName.trim() ? 'locked' : 'inputting')
  const draft = ref<string>(initialName)
  const hasUsedEdit = ref<boolean>(false)
  let committedName = initialName

  const lockTimeout = useTimeoutFn(
    () => {
      phase.value = 'locked'
    },
    editableWindowMs,
    { immediate: false },
  )

  const finalizeCommit = (): void => {
    committedName = draft.value.trim()
    onCommit(committedName)

    if (hasUsedEdit.value) {
      phase.value = 'locked'
      return
    }

    phase.value = 'editable'
    lockTimeout.start()
  }

  const confirmTimeout = useTimeoutFn(finalizeCommit, confirmDelayMs, { immediate: false })

  const requestCommit = (): void => {
    if (phase.value !== 'inputting') return
    if (!draft.value.trim()) return

    phase.value = 'confirming'
    confirmTimeout.start()
  }

  const cancelPendingCommit = (): void => {
    if (phase.value !== 'confirming') return
    confirmTimeout.stop()
    phase.value = 'inputting'
  }

  const startEdit = (): void => {
    if (phase.value !== 'editable' || hasUsedEdit.value) return
    lockTimeout.stop()
    hasUsedEdit.value = true
    phase.value = 'inputting'
  }

  /** 入力中・確定待ちの名前を、待ち時間なしで確定する。空欄の場合は何もしない */
  const commitDraft = (): void => {
    if (phase.value !== 'inputting' && phase.value !== 'confirming') return
    if (!draft.value.trim()) return
    confirmTimeout.stop()
    finalizeCommit()
  }

  /** 再編集できる時間の途中でも固定する。確定していない入力は、最後に確定した名前に戻す */
  const lock = (): void => {
    confirmTimeout.stop()
    lockTimeout.stop()
    draft.value = committedName
    phase.value = 'locked'
  }

  watch(draft, () => {
    if (phase.value === 'confirming') {
      cancelPendingCommit()
    }
  })

  const isNameInputting = computed(() => phase.value === 'inputting')
  const showEditButton = computed(() => phase.value === 'editable')

  return {
    phase,
    draft,
    isNameInputting,
    showEditButton,
    editableWindowMs,
    requestCommit,
    cancelPendingCommit,
    startEdit,
    commitDraft,
    lock,
  }
}
