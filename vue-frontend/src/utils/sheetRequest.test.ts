import { describe, expect, it } from 'vitest'

import { itemKey } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'

import { toRequestGroups } from './sheetRequest'

const { groups } = testDefinition.survey

describe('toRequestGroups', () => {
  it('チェックして評価した項目を、番号と値だけにして定義の順に並べる', () => {
    const checkedItems = {
      [itemKey('second', 1, 1)]: 5,
      [itemKey('common', 1, 2)]: 4,
      [itemKey('common', 1, 1)]: 3,
    }

    expect(toRequestGroups(groups, checkedItems)).toEqual([
      {
        id: 'common',
        questions: [
          {
            id: 1,
            items: [
              { id: 1, value: 3 },
              { id: 2, value: 4 },
            ],
          },
        ],
      },
      { id: 'second', questions: [{ id: 1, items: [{ id: 1, value: 5 }] }] },
    ])
  })

  it('評価が未選択の項目は送らず、項目が残らない設問とグループも送らない', () => {
    const checkedItems = { [itemKey('common', 1, 1)]: null, [itemKey('second', 1, 1)]: 1 }

    expect(toRequestGroups(groups, checkedItems).map((group) => group.id)).toEqual(['second'])
  })
})
