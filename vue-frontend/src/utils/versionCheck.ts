import { useAnswerStore } from '@/stores/useAnswerStore'
import { getDefinition } from '@/utils/definition'

// 回答を初期値に戻したことを示すフラグ。ブラウザには保存しないため、再読み込みで消える
let reset = false

/** ブラウザに保存された回答のバージョンが現在の定義と異なる場合、名前を含めてすべて初期値に戻す。pinia の登録後に呼ぶこと */
export const checkVersion = (): void => {
  const definition = getDefinition()
  if (!definition) return
  const store = useAnswerStore()
  if (store.version === definition.version) return
  store.resetAll()
  reset = true
}

/**
 * 使用中にバージョンが変わった場合（409）に、ページを再読み込みして新しい定義を使う。
 * バージョンを空にしておくことで、再読み込み後の checkVersion で必ず初期値に戻る
 */
export const restartWithNewVersion = (): void => {
  useAnswerStore().version = ''
  window.location.reload()
}

export const wasReset = (): boolean => reset

export const clearReset = (): void => {
  reset = false
}
