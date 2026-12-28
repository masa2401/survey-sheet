import type { Definition } from '@/types'
import { fetchDefinition } from '@/utils/api'

let definition: Definition | null = null

export const loadDefinition = async (): Promise<void> => {
  definition = await fetchDefinition()
}

/**
 * 読み込みに失敗した場合は null を返す。
 * モジュールのトップレベル（関数の外）では呼ばないこと。main.ts が定義を読み込む前に評価されるため、常に null になる。
 */
export const getDefinition = (): Definition | null => definition
