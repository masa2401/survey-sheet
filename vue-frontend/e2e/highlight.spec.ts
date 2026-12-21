import type { Locator } from '@playwright/test'

import { expect, test } from './fixture'

/**
 * 具体的な色を固定せず、選択前後で計算値が変化したことだけを検証する。
 *
 * 対象には `transition-colors` が掛かっており、クリック直後は変化前の値が返る。
 * 素の `expect(...)` はリトライしないため、比較は必ず `expect.poll` で行う。
 */
const styleOf = (locator: Locator, property: string): Promise<string> =>
  locator.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), property)

test.describe('選択状態の見た目', () => {
  test('グループのカードを選択すると背景色がハイライトされる', async ({ topPage }) => {
    await topPage.goto()
    const card = topPage.groupCard('選べるグループ1')
    const checkbox = topPage.groupCheckbox('選べるグループ1')

    await expect(checkbox).not.toBeChecked()
    const before = await styleOf(card, 'background-color')

    await card.click()

    await expect(checkbox).toBeChecked()
    await expect.poll(() => styleOf(card, 'background-color')).not.toBe(before)
  })

  test('カード選択時、タイトルと説明文の文字色が反転する', async ({ topPage }) => {
    await topPage.goto()

    const card = topPage.groupCard('選べるグループ1')
    const checkbox = topPage.groupCheckbox('選べるグループ1')
    const title = card.locator('[data-slot="group-card-title"]')
    const description = card.locator('[data-slot="group-card-description"]')

    const titleBefore = await styleOf(title, 'color')
    const descriptionBefore = await styleOf(description, 'color')

    await card.click()

    await expect(checkbox).toBeChecked()
    await expect.poll(() => styleOf(title, 'color')).not.toBe(titleBefore)
    await expect.poll(() => styleOf(description, 'color')).not.toBe(descriptionBefore)
  })

  test('評価を選ぶと、選んだ段階がハイライトされる', async ({ topPage, surveyPage }) => {
    await topPage.goto()
    await topPage.submit()

    await surveyPage.checkItem('ツールA')

    const level3 = surveyPage.levelRadio('ツールA', 3)
    await expect(level3).toHaveAttribute('data-state', 'unchecked')
    const before = await styleOf(level3, 'background-color')

    await surveyPage.selectLevel('ツールA', 3)

    await expect(level3).toHaveAttribute('data-state', 'checked')
    await expect.poll(() => styleOf(level3, 'background-color')).not.toBe(before)
  })
})
