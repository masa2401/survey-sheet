import type { Page } from '@playwright/test'

import { expect, test } from './fixture'
import { mockShare } from './mocks'
import { buildAnswer } from './testData'

test.describe('レスポンシブ表示', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  const expectNoHorizontalScroll = async (page: Page) => {
    const hasHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(hasHorizontalScroll).toBe(false)
  }

  test('TopPageでモバイル幅の横スクロールが発生しない', async ({ topPage, page }) => {
    await topPage.goto()
    await expect(topPage.startButton).toBeVisible()
    await expectNoHorizontalScroll(page)
  })

  test('SurveyPageでモバイル幅の横スクロールが発生しない', async ({
    topPage,
    surveyPage,
    page,
  }) => {
    await topPage.goto()
    await topPage.submit()
    await expect(surveyPage.submitButton).toBeVisible()
    await expectNoHorizontalScroll(page)
  })

  test('ResultPageでモバイル幅の横スクロールが発生しない', async ({ resultPage, page }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await expect(resultPage.itemCards).toHaveCount(2)
    await expectNoHorizontalScroll(page)
  })

  test('TopPageのグループのカードがモバイル幅で1カラムに切り替わる', async ({ topPage, page }) => {
    await topPage.goto()
    const gridColumns = await page
      .locator('[data-slot="group-cards"]')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns)

    const columnCount = gridColumns.trim().split(/\s+/).length
    expect(columnCount).toBe(1)
  })

  test('ResultPageの項目がモバイル幅で縦積みになる', async ({ resultPage }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))

    await expect(resultPage.itemCards.first().locator('[data-slot="item-info"]')).toHaveCSS(
      'flex-direction',
      'column',
    )
  })

  test('ResultPageの操作ボタン群がモバイル幅で縦積みになる', async ({ resultPage }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))

    await expect(resultPage.buttonGroup).toHaveCSS('flex-direction', 'column')
  })

  test('URL共有のダイアログの中身が320px幅でも収まる', async ({ resultPage, page }) => {
    await page.setViewportSize({ width: 320, height: 667 })
    await mockShare(page)
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openUrlDialog()

    const isOverflowing = await resultPage.urlDialog.evaluate(
      (el) => el.scrollWidth > el.clientWidth,
    )
    expect(isOverflowing).toBe(false)
  })
})
