import { testSheetGroups } from '@/testing/sheet'

import { expect, test } from './fixture'
import {
  CSV_PATH,
  PDF_PATH,
  SHARE_URL,
  mockCsv,
  mockExpiredSheet,
  mockMissingSheet,
  mockPdf,
  mockShare,
  mockShareFailure,
  mockSharedSheet,
} from './mocks'
import { buildAnswer } from './testData'

test.describe('共有リンク', () => {
  test('共有リンクを開くと、作った人の名前と回答が表示される', async ({ resultPage, page }) => {
    await mockSharedSheet(page, { userName: 'テストユーザー', groups: testSheetGroups })
    await resultPage.gotoShared()

    await expect(resultPage.heading).toHaveText('テストユーザーのアンケート')
    await expect(resultPage.itemCards).toHaveText([/ツールB.*\(3\/5\)/, /制作A.*\(5\/5\)/])
    await expect(resultPage.shareButton).toHaveCount(0)
  })

  test('期限切れの共有リンクはエラー画面になる', async ({ resultPage, page }) => {
    await mockExpiredSheet(page, 5)
    await resultPage.gotoShared()

    await expect(resultPage.errorHeading).toHaveText('リンクの有効期限が切れています')
    await expect(page.getByText(/5日間/)).toBeVisible()
  })

  test('存在しない共有リンクはエラー画面になる', async ({ resultPage, page }) => {
    await mockMissingSheet(page)
    await resultPage.gotoShared()

    await expect(resultPage.errorHeading).toHaveText('リンクが見つかりません')
  })
})

test.describe('CSVの保存', () => {
  test('「CSVとして保存」を押すとファイルのURLが開かれ、終わるとメニューが閉じる', async ({
    resultPage,
    page,
  }) => {
    await mockCsv(page)
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openShareMenu()

    const download = resultPage.waitForDownload(CSV_PATH)
    await resultPage.menuItem('CSVとして保存').click()
    await download

    await expect(resultPage.menuItem('ダウンロード完了')).toBeVisible()
    await expect(resultPage.menu).toBeHidden()
    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')
  })
})

test.describe('URL共有', () => {
  test('「URL共有」を押すとダイアログに共有URLが表示され、閉じると結果ページに戻る', async ({
    resultPage,
    page,
  }) => {
    await mockShare(page)
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openUrlDialog()

    await expect(resultPage.menu).toBeHidden()
    await expect(resultPage.urlDialog.getByRole('textbox', { name: '共有URL' })).toHaveValue(
      SHARE_URL,
    )

    await resultPage.urlDialog.getByRole('button', { name: '閉じる' }).click()
    await expect(resultPage.urlDialog).toBeHidden()
    await expect(resultPage.shareButton).toBeFocused()
  })

  test('ダイアログの「コピー」を押すと、共有URLがクリップボードに入る', async ({
    resultPage,
    context,
    browserName,
    page,
  }) => {
    test.skip(browserName !== 'chromium', 'clipboard権限のAPIはChromiumのみ安定動作するため')
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await mockShare(page)
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openUrlDialog()

    await resultPage.urlDialog.getByRole('button', { name: 'コピー' }).click()

    await expect(resultPage.urlDialog.getByRole('button', { name: 'コピー完了' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(SHARE_URL)
  })

  test('保存に失敗した場合、メニューにエラーを表示し、ダイアログは開かない', async ({
    resultPage,
    page,
  }) => {
    await mockShareFailure(page)
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openShareMenu()

    await resultPage.menuItem('URL共有').click()

    await expect(resultPage.menuItem('保存に失敗しました')).toBeVisible()
    await expect(resultPage.urlDialog).toBeHidden()
  })
})

test.describe('PDFの保存', () => {
  test('生成が終わるとファイルのURLが自動で開かれ、メニューが閉じる', async ({
    resultPage,
    page,
  }) => {
    await mockPdf(page, ['generating', 'ready'])
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openShareMenu()

    const download = resultPage.waitForDownload(PDF_PATH)
    await resultPage.menuItem('PDFとして保存').click()
    await expect(resultPage.menuItem(/^PDFを準備中/)).toBeVisible()
    await download

    await expect(resultPage.menuItem('ダウンロード完了')).toBeVisible()
    await expect(resultPage.menu).toBeHidden()
    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')
  })

  test('生成に失敗した場合は再試行でき、成功すればファイルのURLが開かれる', async ({
    resultPage,
    page,
  }) => {
    await mockPdf(page, ['failed', 'generating', 'ready'])
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openShareMenu()

    await resultPage.menuItem('PDFとして保存').click()
    await expect(resultPage.menuItem(/再試行/)).toBeVisible()

    const download = resultPage.waitForDownload(PDF_PATH)
    await resultPage.menuItem(/再試行/).click()
    await expect(resultPage.menuItem(/^PDFを準備中/)).toBeVisible()
    await download

    await expect(resultPage.menuItem('ダウンロード完了')).toBeVisible()
  })
})

test.describe('Gotenbergとの連携用属性', () => {
  test('描画が完了すると data-pdf-ready が付与される', async ({ resultPage, page }) => {
    await mockSharedSheet(page, { userName: 'テストユーザー', groups: testSheetGroups })
    await resultPage.gotoShared()

    await expect(page.locator('[data-pdf-ready]')).toBeAttached()
    await expect(page.locator('[data-pdf-error]')).toHaveCount(0)
  })

  test('シートを取得できなかった場合は data-pdf-error が付与される', async ({
    resultPage,
    page,
  }) => {
    await mockExpiredSheet(page, 5)
    await resultPage.gotoShared()

    await expect(page.locator('[data-pdf-error]')).toBeAttached()
    await expect(page.locator('[data-pdf-ready]')).toHaveCount(0)
  })
})

test.describe('名前が未入力のときの共有ボタン', () => {
  test('ホバーで理由が提示され、クリックしてもメニューが開かない', async ({ resultPage }) => {
    await resultPage.seedAndGoto(buildAnswer(''))

    await resultPage.shareButton.hover()
    await expect(resultPage.guestHint).toBeVisible()
    await expect(resultPage.guestHint).toContainText(
      '名前を入力すると、印刷・共有機能が利用できます',
    )

    await resultPage.clickShareButtonAsGuest()
    await expect(resultPage.menu).toHaveCount(0)
  })

  test('クリックすると名前入力欄へ誘導され、入力後はメニューが開けるようになる', async ({
    resultPage,
  }) => {
    await resultPage.seedAndGoto(buildAnswer(''))

    await resultPage.clickShareButtonAsGuest()
    await expect(resultPage.menu).toHaveCount(0)
    await expect(resultPage.nameInput).toBeFocused()

    await resultPage.fillName('山田太郎')

    await resultPage.openShareMenu()
    await expect(resultPage.menu).toBeVisible()
  })
})
