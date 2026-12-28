/** 応答は添付ファイル（Content-Disposition: attachment）なので、画面は遷移せずにダウンロードだけが始まる */
export const startDownload = (url: string): void => {
  window.location.href = url
}
