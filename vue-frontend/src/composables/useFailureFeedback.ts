import { ref } from 'vue'

import { useTimeoutFn } from '@vueuse/core'

/** 失敗の表示を、成功の表示（`useSuccessFeedback`）と同じ時間だけ続けてから元に戻す */
export const useFailureFeedback = (delay = 2000) => {
  const failure = ref(false)

  const { start } = useTimeoutFn(
    () => {
      failure.value = false
    },
    delay,
    { immediate: false },
  )

  const trigger = () => {
    failure.value = true
    start()
  }

  return { failure, trigger }
}
