/**
 * 画面の固定の文言。値を埋め込む文言は、値を受け取る関数にする。
 * `index.html` の `<title>` と読み込み中の文言は、このファイルを参照できないため `index.html` に直接書いている。
 */
export const createTexts = (scale: string) =>
  ({
    common: {
      backToTop: 'トップへ戻る',
      saving: '保存中...',
      saveFailed: '保存に失敗しました',
      downloaded: 'ダウンロード完了',
    },
    header: {
      /** 定義の読み込みに失敗した場合に表示するアプリ名 */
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
    result: {
      loading: 'データを読み込んでいます',
      /** 名前が未入力の場合に、見出しに表示する名前 */
      guestName: 'Guest',
      value: (value: number, levelCount: number) => `(${value}/${levelCount})`,
      edit: '修正する',
      startOwn: '自分もアンケートに答える',
      expired: {
        title: 'リンクの有効期限が切れています',
        message: (days: number) => `共有リンクの有効期限（${days}日間）が切れています。`,
      },
      notFound: {
        title: 'リンクが見つかりません',
        message: 'お探しのアンケートは存在しないか、削除された可能性があります。',
      },
    },
    nameHeading: {
      placeholder: '名前を入力',
      label: (maxLength: number) => `名前（${maxLength}文字まで）`,
      edit: '名前を編集する',
    },
    shareMenu: {
      open: '結果を印刷/共有',
      nameRequiredHint: '名前を入力すると、印刷・共有機能が利用できます',
      print: '印刷する',
      csv: 'CSVとして保存',
      url: 'URL共有',
    },
    shareUrlDialog: {
      title: 'URL共有',
      url: '共有URL',
      copy: 'コピー',
      copied: 'コピー完了',
      copyFailed: 'コピーできませんでした。URLを選択してコピーしてください。',
      close: '閉じる',
    },
    pdfButton: {
      save: 'PDFとして保存',
      generating: 'PDFを準備中...',
      slow: 'PDF処理に時間がかかっています...',
      failed: 'PDF生成に失敗（再試行）',
      progress: 'PDFの生成状況',
    },
    returnMenu: {
      keep: 'そのまま戻る',
      restart: '最初からやり直す',
      confirmTitle: '最初からやり直しますか？',
      confirmMessage: '名前と回答がすべて消えます。',
      cancel: 'キャンセル',
    },
  }) as const

export type Texts = ReturnType<typeof createTexts>
