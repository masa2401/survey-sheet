/**
 * 画面の固定の文言。値を差し込む文は、値を受け取る関数にする。
 * `index.html` の `<title>` と読み込み中の表示の文は、ここを読めないので `index.html` に直接書いてある。
 */
export const createTexts = () =>
  ({
    common: {
      backToTop: 'トップへ戻る',
    },
    header: {
      /** 定義の読み込みに失敗したときに出すアプリ名 */
      appName: 'アンケート',
      backToTop: (appName: string) => `${appName}（トップページへ戻る）`,
      onTop: (appName: string) => `${appName}（TOPページ）`,
    },
    themeToggle: {
      toLight: 'ライトテーマに切り替える',
      toDark: 'ダークテーマに切り替える',
    },
    notFound: {
      title: 'ページが見つかりません',
      messageLines: ['お探しのページは存在しないか、', '移動または削除された可能性があります。'],
    },
    loadError: {
      title: '読み込みに失敗しました',
      message: '一時的な問題で読み込めませんでした。時間をおいて再度お試しください。',
      reload: '再読み込み',
    },
  }) as const

export type Texts = ReturnType<typeof createTexts>
