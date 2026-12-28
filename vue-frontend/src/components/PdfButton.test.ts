import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'

import type { PdfState } from '@/composables/usePdfStatus'

import PdfButton from './PdfButton.vue'

/**
 * `ShareMenuItem` は `DropdownMenuItem` 由来で `MenuRoot` のコンテキストを要求する。
 * ここで検証したいのは state から表示・フィードバック・選択の可否への対応付けなので、
 * 受け取った props を DOM 属性として出力するクリック駆動のスタブへ差し替える。
 */
const MENU_ITEM_STUB = {
  props: {
    icon: String,
    text: String,
    feedback: String,
    spin: Boolean,
    disabled: Boolean,
    closeOnSelect: Boolean,
  },
  emits: ['click'],
  template: `<button
      :data-feedback="feedback"
      :data-disabled="disabled || undefined"
      @click="$emit('click')"
    >{{ text }}<slot /></button>`,
}

const renderPdfButton = (state: PdfState, progress = 0) =>
  render(PdfButton, {
    props: { state, progress },
    global: { stubs: { ShareMenuItem: MENU_ITEM_STUB } },
  })

const menuItem = () => screen.getByRole('button')

const progressBar = () => screen.queryByRole('progressbar', { name: 'PDFの生成状況' })

describe('PdfButton', () => {
  // ─── 開始前 ─────────────────────────────────────

  it('idle 状態では「PDFとして保存」と表示され、バーは表示されない', () => {
    renderPdfButton('idle')

    expect(menuItem()).toHaveTextContent('PDFとして保存')
    expect(progressBar()).not.toBeInTheDocument()
    expect(menuItem()).not.toHaveAttribute('data-feedback')
    expect(menuItem()).not.toHaveAttribute('data-disabled')
  })

  // ─── 生成中 ─────────────────────────────────────

  it('generating 状態では「PDFを準備中...」と進捗バーが表示され、選択できない', () => {
    renderPdfButton('generating', 42)

    expect(menuItem()).toHaveTextContent('PDFを準備中...')
    expect(progressBar()).toHaveAttribute('aria-valuenow', '42')
    expect(menuItem()).toHaveAttribute('data-disabled')
  })

  it('slow 状態では文言が切り替わり、バーは表示されたままになる', () => {
    renderPdfButton('slow', 100)

    expect(menuItem()).toHaveTextContent('PDF処理に時間がかかっています...')
    expect(progressBar()).toBeInTheDocument()
  })

  // ─── 完了 ───────────────────────────────────────

  it('ready 状態では「ダウンロード完了」と表示され、バーは消える', () => {
    renderPdfButton('ready')

    expect(menuItem()).toHaveTextContent('ダウンロード完了')
    expect(progressBar()).not.toBeInTheDocument()
    expect(menuItem()).toHaveAttribute('data-feedback', 'success')
    expect(menuItem()).not.toHaveAttribute('data-disabled')
  })

  // ─── 失敗 ───────────────────────────────────────

  it('error 状態では再試行の文言になり、バーは消える', () => {
    renderPdfButton('error')

    expect(menuItem()).toHaveTextContent('PDF生成に失敗（再試行）')
    expect(progressBar()).not.toBeInTheDocument()
    expect(menuItem()).toHaveAttribute('data-feedback', 'error')
    expect(menuItem()).not.toHaveAttribute('data-disabled')
  })

  it.each(['idle', 'error'] as const)(
    '%s 状態でクリックすると click が emit される',
    async (state) => {
      const user = userEvent.setup()
      const { emitted } = renderPdfButton(state)

      await user.click(menuItem())

      expect(emitted('click')).toHaveLength(1)
    },
  )
})
