import { itemKey } from '@/stores/useAnswerStore'
import type { Group, SheetRequestGroup } from '@/types'

/** チェックした項目を、シートの API に送る形に並べる。評価が未選択の項目は送らない */
export const toRequestGroups = (
  groups: Group[],
  checkedItems: Record<string, number | null>,
): SheetRequestGroup[] =>
  groups
    .map((group) => ({
      id: group.id,
      questions: group.questions
        .map((question) => ({
          id: question.id,
          items: question.items.flatMap((item) => {
            const value = checkedItems[itemKey(group.id, question.id, item.id)]
            return value == null ? [] : [{ id: item.id, value }]
          }),
        }))
        .filter((question) => question.items.length > 0),
    }))
    .filter((group) => group.questions.length > 0)
