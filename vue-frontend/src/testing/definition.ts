import type { Definition } from '@/types'

/**
 * テストで使う定義の API の応答。表示設定はバックエンドが既定値を適用した後の値にしている。
 *
 * コンポーネントのテストでは `getDefinition` をモックし、`beforeEach` で毎回この値を入れ直す。
 * `restoreMocks: true` でも `vi.mock` の `vi.fn` に差し替えた戻り値（null など）は次のテストに残るため。
 *
 * ```ts
 * vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
 * beforeEach(() => {
 *   vi.mocked(getDefinition).mockReturnValue(testDefinition)
 * })
 * ```
 */
export const testDefinition: Definition = {
  version: 'test-version',
  survey: {
    groups: [
      {
        id: 'common',
        label: '共通',
        selectable: false,
        description: null,
        questions: [
          {
            id: 1,
            title: 'ツール',
            prompt: '使ったことのあるツールを選んでください。',
            items: [
              { id: 1, label: 'ツールA' },
              { id: 2, label: 'ツールB' },
            ],
          },
        ],
      },
      {
        id: 'first',
        label: '選べるグループ1',
        selectable: true,
        description: '1つ目の選べるグループの説明',
        questions: [
          {
            id: 1,
            title: '言語',
            prompt: '使ったことのある言語を選んでください。',
            items: [
              { id: 1, label: '言語A' },
              { id: 2, label: '言語B' },
            ],
          },
        ],
      },
      {
        id: 'second',
        label: '選べるグループ2',
        selectable: true,
        description: null,
        questions: [
          {
            id: 1,
            title: '制作',
            prompt: '経験のある制作を選んでください。',
            items: [{ id: 1, label: '制作A' }],
          },
        ],
      },
    ],
  },
  display: {
    appName: 'テストのアンケート',
    appIcon: 'fa-solid fa-pen-to-square',
    fileName: '{name}_アンケート_{date}',
    scale: { name: '評価', levels: ['低い', 'やや低い', 'ふつう', 'やや高い', '高い'] },
    groupIcons: { common: 'fa-solid fa-briefcase', first: 'fa-solid fa-desktop' },
    top: { banner: null, heading: '該当するカテゴリを選択してください(複数選択可)' },
    result: { heading: '{name}のアンケート' },
    csv: { itemHeading: '評価項目' },
  },
  icons: {
    app: '/api/icons/solid/pen-to-square.svg',
    groups: { common: '/api/icons/solid/briefcase.svg', first: '/api/icons/solid/desktop.svg' },
  },
  limits: { userNameMaxLength: 20 },
}
