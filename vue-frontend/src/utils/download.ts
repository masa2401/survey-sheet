/** 応答は添付ファイル（Content-Disposition: attachment）なので、画面は移らずにダウンロードだけが始まる */
export const startDownload = (url: string): void => {
  window.location.href = url
}
