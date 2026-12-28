import { expect, test } from './fixture'
import { buildAnswer } from './testData'

test.describe('「トップへ戻る」のメニュー', () => {
  test('「そのまま戻る」を押すと、回答を残したままトップへ戻る', async ({
    topPage,
    surveyPage,
    resultPage,
    page,
  }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openReturnMenu()
    await resultPage.menuItem('そのまま戻る').click()

    await expect(page).toHaveURL(/#\/$/)
    await expect(topPage.groupCheckbox('選べるグループ1')).toBeChecked()

    await topPage.submit()
    await expect(surveyPage.itemCheckbox('ツールA')).toBeChecked()
    await expect(surveyPage.levelRadio('ツールA', 3)).toBeChecked()
  })

  test('確認ダイアログで「最初からやり直す」を押すと、名前と回答が消えてトップへ戻る', async ({
    topPage,
    surveyPage,
    resultPage,
    page,
  }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openRestartDialog()
    await expect(resultPage.restartDialog).toContainText('名前と回答がすべて消えます。')
    await resultPage.restartDialog.getByRole('button', { name: '最初からやり直す' }).click()

    await expect(page).toHaveURL(/#\/$/)
    await expect(topPage.groupCheckbox('選べるグループ1')).not.toBeChecked()

    await topPage.submit()
    await expect(surveyPage.itemCheckbox('ツールA')).not.toBeChecked()

    await surveyPage.checkItem('ツールA')
    await surveyPage.selectLevel('ツールA', 2)
    await surveyPage.submit()
    await expect(resultPage.nameInput).toHaveValue('')
  })

  test('確認ダイアログで「キャンセル」を押すと、結果ページのまま回答も残る', async ({
    resultPage,
    page,
  }) => {
    await resultPage.seedAndGoto(buildAnswer('山田太郎'))
    await resultPage.openRestartDialog()
    await resultPage.restartDialog.getByRole('button', { name: 'キャンセル' }).click()

    await expect(resultPage.restartDialog).toBeHidden()
    await expect(page).toHaveURL(/#\/result$/)
    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')
    await expect(resultPage.itemCards).toHaveCount(2)
  })
})
