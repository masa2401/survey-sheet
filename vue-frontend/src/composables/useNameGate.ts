import { computed } from 'vue'

import { useAnswerStore } from '@/stores/useAnswerStore'
import { getScrollBehavior } from '@/utils/motion'

const NAME_INPUT_SELECTOR = '[data-slot="name-input"]'

export const useNameGate = () => {
  const store = useAnswerStore()
  const hasName = computed<boolean>(() => store.userName.trim() !== '')

  const focusInput = (): void => {
    document.querySelector<HTMLInputElement>(NAME_INPUT_SELECTOR)?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: getScrollBehavior() })
  }

  return {
    hasName,
    focusInput,
  }
}
