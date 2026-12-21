import type { useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'

/** ブラウザに保存される回答の状態 */
export type SavedAnswer = Pick<
  ReturnType<typeof useAnswerStore>,
  'userName' | 'selectedGroupIds' | 'checkedItems' | 'version' | 'idempotencyKey'
>

/** 共通の「ツールA」と、選べるグループ1の「言語A」に回答した状態 */
export const buildAnswer = (userName: string): SavedAnswer => ({
  userName,
  selectedGroupIds: ['first'],
  checkedItems: { 'common:1:1': 3, 'first:1:1': 4 },
  version: testDefinition.version,
  idempotencyKey: '3f0e8a52-6c1d-4b7e-9a24-5d8c1f7b2e60',
})
