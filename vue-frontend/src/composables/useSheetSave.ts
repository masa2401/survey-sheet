import { useAnswerStore } from '@/stores/useAnswerStore'
import type { SaveSheetRequest } from '@/types'
import type { PostSheetResult } from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { toRequestGroups } from '@/utils/sheetRequest'
import { restartWithNewVersion } from '@/utils/versionCheck'

/** シートを保存する API（URL 共有・CSV・PDF）を1つ受け取って送る。失敗したら null */
export type SaveSheet = <T>(
  send: (request: SaveSheetRequest) => Promise<PostSheetResult<T>>,
) => Promise<T | null>

interface Options {
  /** 送る直前。入力中の名前を確定する機会にする */
  onSave: () => void
  onSaved: () => void
}

export const useSheetSave = ({ onSave, onSaved }: Options): SaveSheet => {
  const store = useAnswerStore()

  const buildRequest = (): SaveSheetRequest => ({
    idempotencyKey: store.idempotencyKey,
    version: store.version,
    userName: store.userName,
    groups: toRequestGroups(getDefinition()?.survey.groups ?? [], store.checkedItems),
  })

  return async (send) => {
    onSave()
    let request = buildRequest()
    let result = await send(request)

    // 応答が届かなかった保存の後で名前を変えた場合など。新しいシートとして1回だけ送り直す
    if (result.status === 'keyConflict' && request.idempotencyKey === store.idempotencyKey) {
      store.renewIdempotencyKey()
      request = buildRequest()
      result = await send(request)
    }

    if (result.status === 'versionMismatch') {
      restartWithNewVersion()
      // 読み込み直しが終わるまで、押したボタンを処理中の表示のままにする
      return new Promise(() => {})
    }
    // 待つ間に回答が変わっていたら、前の回答のシートなので使わない
    if (result.status !== 'success' || request.idempotencyKey !== store.idempotencyKey) return null

    onSaved()
    return result.data
  }
}
