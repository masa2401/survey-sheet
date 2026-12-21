import type { Locator, Page } from '@playwright/test'

import { SHARED_PAGE } from '../mocks'
import type { SavedAnswer } from '../testData'

/** `useAnswerStore` の保存先のキー（ストアの ID） */
const STORAGE_KEY = 'answer'

export class ResultPage {
  readonly page: Page
  readonly heading: Locator
  readonly nameInput: Locator
  readonly editNameButton: Locator
  readonly shareButton: Locator
  readonly returnButton: Locator
  readonly guestHint: Locator
  readonly buttonGroup: Locator
  readonly errorHeading: Locator
  readonly itemCards: Locator
  readonly menu: Locator
  readonly urlDialog: Locator
  readonly restartDialog: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { level: 2, name: /のアンケート$/ })
    this.nameInput = page.getByRole('textbox', { name: /^名前/ })
    this.editNameButton = page.getByRole('button', { name: '名前を編集する' })
    this.shareButton = page.getByRole('button', { name: '結果を印刷/共有' })
    this.returnButton = page.getByRole('button', { name: 'トップへ戻る' })
    // Reka の Tooltip は role="tooltip" を VisuallyHidden な span に付け、
    // そこに aria-hidden="true" も付ける。getByRole('tooltip') は既定の
    // includeHidden: false に弾かれて見つからないため、目に見える側を data-slot で取る。
    this.guestHint = page.locator('[data-slot="tooltip-content"]')
    this.buttonGroup = page.locator('[data-slot="result-actions"]')
    this.errorHeading = page.locator('[data-slot="error-panel-title"]')
    this.itemCards = page.locator('[data-slot="item-card"]')
    this.menu = page.getByRole('menu')
    this.urlDialog = page.getByRole('dialog', { name: 'URL共有' })
    this.restartDialog = page.getByRole('alertdialog', { name: '最初からやり直しますか？' })
  }

  /** 共有リンクを開く */
  async gotoShared(): Promise<void> {
    await this.page.goto(SHARED_PAGE)
  }

  /**
   * TOP と設問の画面を操作せず、回答をブラウザに直接書き込んで結果ページを開く。
   * 書き込みはページを読み込むたびに走るので、すでに保存があれば何もしない。
   */
  async seedAndGoto(answer: SavedAnswer): Promise<void> {
    await this.page.addInitScript(
      ({ key, value }) => {
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value)
      },
      { key: STORAGE_KEY, value: JSON.stringify(answer) },
    )
    await this.page.goto('/#/result')
  }

  /** 名前を入力し、確定する（「名前を編集する」が出る）まで待つ */
  async fillName(name: string): Promise<void> {
    await this.nameInput.fill(name)
    await this.nameInput.blur()
    await this.editNameButton.waitFor({ state: 'visible' })
  }

  menuItem(name: string | RegExp): Locator {
    return this.page.getByRole('menuitem', { name })
  }

  async openShareMenu(): Promise<void> {
    await this.shareButton.click()
    await this.menu.waitFor({ state: 'visible' })
  }

  async openReturnMenu(): Promise<void> {
    await this.returnButton.click()
    await this.menu.waitFor({ state: 'visible' })
  }

  async openUrlDialog(): Promise<void> {
    await this.openShareMenu()
    await this.menuItem('URL共有').click()
    await this.urlDialog.waitFor({ state: 'visible' })
  }

  async openRestartDialog(): Promise<void> {
    await this.openReturnMenu()
    await this.menuItem('最初からやり直す').click()
    await this.restartDialog.waitFor({ state: 'visible' })
  }

  /**
   * 名前が未入力のときの共有ボタンをクリックする。
   *
   * `BaseButton` は `inactive` prop で `aria-disabled="true"` を付ける。
   * Playwright の `click()` はこれを無効と判定し、`enabled` を待ち続けてタイムアウトする。
   * アプリ側は意図的にクリックを受けて名前入力欄へ誘導するため、force で検査を外す。
   */
  async clickShareButtonAsGuest(): Promise<void> {
    // eslint-disable-next-line playwright/no-force-option -- aria-disabled なボタンを意図的に押すため
    await this.shareButton.click({ force: true })
  }

  /**
   * ファイルの URL が開かれるのを待つ。
   * WebKit は `page.route` で返した応答をダウンロードとして扱わず、`download` イベントが起きない
   */
  async waitForDownload(path: string): Promise<void> {
    await this.page.waitForRequest(path)
  }
}
