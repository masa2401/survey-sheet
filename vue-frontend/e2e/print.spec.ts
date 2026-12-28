import { expect, test } from './fixture'
import { buildAnswer } from './testData'

test.describe('印刷スタイル', () => {
  test.beforeEach(async ({ resultPage }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await expect(resultPage.itemCards).toHaveCount(2)
  })

  test('印刷プレビュー時に操作ボタン群が非表示になる', async ({ resultPage, page }) => {
    await expect(resultPage.buttonGroup).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(resultPage.buttonGroup).toBeHidden()
  })

  test('印刷プレビュー時、ヘッダーとフッターも非表示になる', async ({ page }) => {
    await page.emulateMedia({ media: 'print' })

    await expect(page.locator('header')).toBeHidden()
    await expect(page.locator('footer')).toBeHidden()
  })

  test('印刷時、項目がページの途中で分割されない', async ({ resultPage, page }) => {
    await page.emulateMedia({ media: 'print' })

    await expect(resultPage.itemCards.first()).toHaveCSS('break-inside', 'avoid')
  })

  test('印刷時、グループのCardがブロックレイアウトへ切り替わる', async ({ page }) => {
    // WebKit は column フレックスのページ分割が未実装で、内側の break-inside: avoid が
    // 効かない。印刷時のみブロック化して分割可能にしている。この指定が外れると
    // WebKit でのみ改ページ位置が崩れるため、computed style で回帰を検出する。
    // 分割結果そのものは検証できない（page.pdf() は Chromium 専用）。
    await page.emulateMedia({ media: 'print' })

    // 先頭は凡例を持つヘッダー Card。こちらは break-inside: avoid で
    // ページをまたがせない前提のためフレックスのまま残す。検証対象は2枚目以降。
    await expect(page.locator('[data-slot="card"]').nth(1)).toHaveCSS('display', 'block')
  })

  test('印刷時、項目の横並びレイアウトは維持される', async ({ page }) => {
    // Card のブロック化が中身のフレックスへ波及していないことの確認。
    // item-info は Card の孫以下で独立したフレックスコンテキストを持つため、
    // 親の display に関わらず横並びが保たれる。
    await page.emulateMedia({ media: 'print' })

    const itemInfo = page.locator('[data-slot="item-info"]').first()
    await expect(itemInfo).toHaveCSS('display', 'flex')
    await expect(itemInfo).toHaveCSS('flex-direction', 'row')
  })

  test('印刷時、Cardの背景と影が消える', async ({ page }) => {
    await page.emulateMedia({ media: 'print' })

    const transparent = 'rgba(0, 0, 0, 0)'
    const cards = page.locator('[data-slot="card"]')
    await expect(cards).toHaveCount(3)
    for (const card of await cards.all()) {
      await expect(card).toHaveCSS('background-color', transparent)
      // Tailwind は、影が無い場合も透明な影を並べた値を設定する
      const shadow = await card.evaluate((el) => getComputedStyle(el).boxShadow)
      expect(shadow.replaceAll(transparent, '')).not.toMatch(/[a-z]+\(/)
    }
  })
})
