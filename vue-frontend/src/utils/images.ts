/** 画像を読み終えるまで待つ。読めない画像があっても、待ち続けずに終える */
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
