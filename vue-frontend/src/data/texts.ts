/**
 * 画面の固定の文言。値を差し込む文は、値を受け取る関数にする。
 * `index.html` の `<title>` と読み込み中の表示の文は、ここを読めないので `index.html` に直接書いてある。
 */
export const createTexts = (scale: string) =>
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
    top: {
      versionReset: 'バージョンが変わったため、再度入力をお願いします',
      noSelectionHint: '選択しない場合は、共通の質問のみ表示されます',
      start: 'アンケートを開始',
      startDisabledHint: '1つ以上選択すると開始できます',
    },
    survey: {
      guide: `以下の質問で該当する項目を選択後、${scale}を選択してください。`,
      levelRequiredDescription: `チェックを入れた項目には、${scale}の選択が必須です。`,
      noAnswers: '1つ以上の項目に回答してから次へ進んでください',
      submitHint: `すべてのチェック項目に${scale}を選択してください`,
      next: '次へ進む',
    },
    answerItem: {
      levelRequired: `${scale}を選択してください`,
      levels: (label: string) => `${label} の${scale}`,
      level: (level: number, description: string) => `${scale} ${level}: ${description}`,
    },
    scaleGuide: {
      level: (stars: string, description: string) => `${stars}： ${description}`,
    },
    validationAlert: {
      title: '入力エラー',
      count: (count: number) => `（${count}件）`,
    },
  }) as const

export type Texts = ReturnType<typeof createTexts>
