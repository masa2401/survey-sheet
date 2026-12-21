import type { LocationQuery } from 'vue-router'

/**
 * 共有 URL（`/#/result?id=…`）のシートの ID。同名のキーが複数ある場合は先頭を使う。
 * クエリは vue-router が解析した `route.query` / `to.query` を受け取る。
 * `window.location` を読むと、ナビゲーションガードの中では遷移元の URL を見てしまうため。
 */
export const getIdFromQuery = (query: LocationQuery): string | null => {
  const { id } = query
  return (Array.isArray(id) ? id[0] : id) ?? null
}

/**
 * 入力欄の中身をコピーする。ボタンを押した処理の中で、間を空けずに呼ぶ。
 * `navigator.clipboard` は HTTPS か localhost でしか使えないので、使えなければ `execCommand` でコピーする
 */
export const copyFromInput = async (input: HTMLInputElement): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(input.value)
    return true
  } catch {
    input.focus()
    input.select()
    return document.execCommand('copy')
  }
}
