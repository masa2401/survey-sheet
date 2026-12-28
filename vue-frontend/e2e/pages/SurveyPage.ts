import type { Locator, Page } from '@playwright/test'

export class SurveyPage {
  readonly page: Page
  readonly submitButton: Locator
  readonly errorMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.submitButton = page.getByRole('button', { name: '次へ進む' })
    this.errorMessage = page.locator('#error-message')
  }

  itemCheckbox(label: string): Locator {
    return this.page.getByRole('checkbox', { name: label })
  }

  /** 項目の評価のラジオ。アクセシブル名は `評価 3: ふつう` の形式なので、前方一致で取得する */
  levelRadio(label: string, level: number): Locator {
    return this.page
      .getByRole('radiogroup', { name: `${label} の評価` })
      .getByRole('radio', { name: new RegExp(`^評価 ${level}:`) })
  }

  async checkItem(label: string): Promise<void> {
    await this.itemCheckbox(label).check()
  }

  async selectLevel(label: string, level: number): Promise<void> {
    await this.levelRadio(label, level).click()
  }

  async submit(): Promise<void> {
    await this.submitButton.click()
  }
}
