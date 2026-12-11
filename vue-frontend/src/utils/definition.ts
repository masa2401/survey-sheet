import type { Definition } from '@/types'
import { fetchDefinition } from '@/utils/api'

let definition: Definition | null = null

export const loadDefinition = async (): Promise<void> => {
  definition = await fetchDefinition()
}

/**
 * 読み込みに失敗したときは null を返す。
 * ファイルの一番上（関数の外）では呼ばない。モジュールの評価は main.ts の読み込みより先なので、常に null になる。
 */
export const getDefinition = (): Definition | null => definition
