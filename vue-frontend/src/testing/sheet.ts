import type { SheetGroup } from '@/types'

/** テストで使う、文言つきの回答。`testDefinition` の項目に回答した内容 */
export const testSheetGroups: SheetGroup[] = [
  {
    id: 'common',
    label: '共通',
    questions: [{ id: 1, title: 'ツール', items: [{ id: 2, label: 'ツールB', value: 3 }] }],
  },
  {
    id: 'second',
    label: '選べるグループ2',
    questions: [{ id: 1, title: '制作', items: [{ id: 1, label: '制作A', value: 5 }] }],
  },
]
