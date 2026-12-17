import { useAnswerStore } from '@/stores/useAnswerStore'
import { getDefinition } from '@/utils/definition'

// 戻したことの印。ブラウザには保存しないので、再読み込みで消える
let reset = false

/** ブラウザに残った回答の版が今の定義と違えば、名前を含めてすべて初期値に戻す。pinia を使い始めた後に呼ぶ */
export const checkVersion = (): void => {
  const definition = getDefinition()
  if (!definition) return
  const store = useAnswerStore()
  if (store.version === definition.version) return
  store.resetAll()
  reset = true
}

export const wasReset = (): boolean => reset

export const clearReset = (): void => {
  reset = false
}
