import { expect, test } from './fixture'
import { buildAnswer } from './testData'

test.describe('ページ遷移フロー', () => {
  test('回答から結果の表示、名前の入力まで一連の操作ができる', async ({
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
    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')
  })

  test('グループを選んで回答すると、結果ページにその内容が反映される', async ({
    topPage,
    surveyPage,
    resultPage,
  }) => {
    await topPage.goto()
    await topPage.selectGroup('選べるグループ1')
    await topPage.submit()

    await surveyPage.checkItem('言語A')
    await surveyPage.selectLevel('言語A', 4)
    await surveyPage.submit()

    await expect(resultPage.itemCards).toHaveCount(1)
    await expect(resultPage.itemCards).toContainText('言語A')
    await expect(resultPage.itemCards).toContainText('(4/5)')
  })

  test('チェックはしたが評価が未選択の場合はエラーが表示され進めない', async ({
    topPage,
    surveyPage,
    page,
  }) => {
    await topPage.goto()
    await topPage.selectGroup('選べるグループ1')
    await topPage.submit()

    await surveyPage.checkItem('言語A')
    await surveyPage.submit()

    await expect(surveyPage.errorMessage).toBeVisible()
    await expect(page).toHaveURL(/#\/survey/)
  })
})

test.describe('名前の再編集', () => {
  test('確定した名前は「名前を編集する」から再編集でき、2回目の確定は編集ボタンを経由せず即ロックされる', async ({
    resultPage,
  }) => {
    await resultPage.seedAndGoto(buildAnswer(''))

    await resultPage.fillName('山田太郎')
    await expect(resultPage.heading).toHaveText('山田太郎のアンケート')

    await resultPage.editNameButton.click()
    await expect(resultPage.nameInput).toBeEditable()

    await resultPage.nameInput.fill('田中次郎')
    await resultPage.nameInput.blur()

    await expect(resultPage.heading).toHaveText('田中次郎のアンケート')
    await expect(resultPage.editNameButton).toBeHidden()
  })
})
