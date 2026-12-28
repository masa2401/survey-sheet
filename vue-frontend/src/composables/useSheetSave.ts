import { useAnswerStore } from '@/stores/useAnswerStore'
import type { SaveSheetRequest } from '@/types'
import type { PostSheetResult } from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { toRequestGroups } from '@/utils/sheetRequest'
import { restartWithNewVersion } from '@/utils/versionCheck'

/** シートを保存する API の関数（URL 共有・CSV・PDF）を受け取り、リクエストを送信する。失敗した場合は null を返す */
export type SaveSheet = <T>(
  send: (request: SaveSheetRequest) => Promise<PostSheetResult<T>>,
) => Promise<T | null>

interface Options {
  /** 送信の直前に呼ばれる。入力中の名前を確定するために使う */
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

    // 保存の応答が届かないまま名前を変更した場合などに起きる。新しいシートとして1回だけ再送信する
    if (result.status === 'keyConflict' && request.idempotencyKey === store.idempotencyKey) {
      store.renewIdempotencyKey()
      request = buildRequest()
      result = await send(request)
    }

    if (result.status === 'versionMismatch') {
      restartWithNewVersion()
      // 再読み込みが終わるまで、押したボタンを処理中の表示のままにする
      return new Promise(() => {})
    }
    // 応答を待つ間に回答が変わった場合、変更前の回答のシートなので使わない
    if (result.status !== 'success' || request.idempotencyKey !== store.idempotencyKey) return null

    onSaved()
    return result.data
  }
}
