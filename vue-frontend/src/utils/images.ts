/** 画像の読み込みが終わるまで待つ。読み込めない画像があっても、待ち続けずに完了する */
export const waitForImages = async (urls: string[]): Promise<void> => {
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const image = new Image()
          image.onload = () => resolve()
          image.onerror = () => resolve()
          image.src = url
        }),
    ),
  )
}
