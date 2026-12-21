import { expect, test } from './fixture'

test.describe('データ永続化', () => {
  test('リロードしても入力途中のデータが復元される', async ({ topPage, surveyPage }) => {
    await topPage.goto()
    await topPage.submit()

    await surveyPage.checkItem('ツールA')
    await surveyPage.page.reload()

    await expect(surveyPage.itemCheckbox('ツールA')).toBeChecked()
  })

  test('評価もリロード後に復元される', async ({ topPage, surveyPage }) => {
    await topPage.goto()
    await topPage.submit()

    await surveyPage.checkItem('ツールA')
    await surveyPage.selectLevel('ツールA', 5)
    await surveyPage.page.reload()

    await expect(surveyPage.levelRadio('ツールA', 5)).toBeChecked()
  })

  test('ResultPage まで進んだ状態でリロードしても回答内容が保たれる', async ({
    topPage,
    surveyPage,
    resultPage,
    page,
  }) => {
    await topPage.goto()
    await topPage.submit()
    await surveyPage.checkItem('ツールA')
    await surveyPage.selectLevel('ツールA', 3)
    await surveyPage.submit()
    await expect(page).toHaveURL(/#\/result/)

    await page.reload()

    await expect(resultPage.itemCards).toContainText('ツールA')
    await expect(page).toHaveURL(/#\/result/)
  })

  test('名前を確定した状態でリロードしても入力した名前が保たれる', async ({
    topPage,
    surveyPage,
    resultPage,
  }) => {
    await topPage.goto()
    await topPage.submit()
    await surveyPage.checkItem('ツールA')
    await surveyPage.selectLevel('ツールA', 3)
    await surveyPage.submit()

    await resultPage.fillName('山田太郎')
    await resultPage.page.reload()

    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')
  })

  test('回答が無い状態でResultPageへ直接アクセスするとトップへ戻される', async ({
    topPage,
    page,
  }) => {
    await page.goto('/#/result')

    await expect(topPage.startButton).toBeVisible()
    await expect(page).toHaveURL(/#\/$/)
  })
})
