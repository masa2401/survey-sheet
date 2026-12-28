import { type ComputedRef, computed, ref } from 'vue'

import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import type { Group, ValidationError } from '@/types'

/** 未完成（チェック済みかつ評価が未選択）の項目を、位置を特定できる形で表す */
type IncompleteItem = {
  groupId: string
  questionId: number
  itemId: number
  groupLabel: string
  questionTitle: string
}

const isSameItem = (a: IncompleteItem, b: IncompleteItem): boolean =>
  a.groupId === b.groupId && a.questionId === b.questionId && a.itemId === b.itemId

export const useValidation = (groups: ComputedRef<Group[]>) => {
  const store = useAnswerStore()
  const hasAttemptedSubmit = ref<boolean>(false)

  /** 直近の送信時に未完成だった項目。エラー表示の対象をこの項目に固定する */
  const snapshot = ref<IncompleteItem[]>([])

  const collectIncomplete = (): IncompleteItem[] =>
    groups.value.flatMap((group) =>
      group.questions.flatMap((question) =>
        question.items
          .filter((item) => store.checkedItems[itemKey(group.id, question.id, item.id)] === null)
          .map((item) => ({
            groupId: group.id,
            questionId: question.id,
            itemId: item.id,
            groupLabel: group.label,
            questionTitle: question.title,
          })),
      ),
    )

  /**
   * 直近の送信時に未完成だった項目のうち、現在も評価が未選択のものだけを返す。
   * 評価を選ぶとエラーはその場で消えるが、新しいエラーは次の送信まで追加されない。
   */
  const validationErrors = computed<ValidationError[]>(() =>
    collectIncomplete()
      .filter((item) => snapshot.value.some((flagged) => isSameItem(flagged, item)))
      .map(({ groupLabel, questionTitle }) => ({ groupLabel, questionTitle })),
  )

  const validate = (): boolean => {
    hasAttemptedSubmit.value = true
    snapshot.value = collectIncomplete()
    return snapshot.value.length === 0
  }

  /** 指定した設問のうち、直近の送信時に未完成だった項目の番号を返す。現在も未選択かどうかは問わない */
  const getInvalidItemIds = (groupId: string, questionId: number): number[] =>
    snapshot.value
      .filter((flagged) => flagged.groupId === groupId && flagged.questionId === questionId)
      .map((flagged) => flagged.itemId)

  const isSubmitDisabled = computed(
    () => hasAttemptedSubmit.value && validationErrors.value.length > 0,
  )

  return {
    validationErrors,
    hasAttemptedSubmit,
    validate,
    isSubmitDisabled,
    getInvalidItemIds,
  }
}
