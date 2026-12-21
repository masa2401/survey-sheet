import type { Locator, Page } from '@playwright/test'

export class TopPage {
  readonly page: Page
  readonly startButton: Locator

  constructor(page: Page) {
    this.page = page
    this.startButton = page.getByRole('button', { name: 'アンケートを開始' })
  }

  async goto(): Promise<void> {
    await this.page.goto('/')
  }

  groupCheckbox(label: string): Locator {
    return this.page.getByRole('checkbox', { name: label })
  }

  groupCard(label: string): Locator {
    return this.page.locator('[data-slot="group-card"]').filter({ has: this.groupCheckbox(label) })
  }

  async selectGroup(label: string): Promise<void> {
    await this.groupCard(label).click()
  }

  async submit(): Promise<void> {
    await this.startButton.click()
  }
}
