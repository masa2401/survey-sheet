import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AnswerItem from '@/components/AnswerItem.vue'
import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const WARNING_TEXT = '評価を選択してください'

const renderAnswerItem = (
  props: { checked?: boolean; value?: number | null; invalid?: boolean } = {},
) =>
  render(AnswerItem, {
    props: { label: 'ツールA', checked: false, ...props },
    global: { stubs: { 'font-awesome-icon': true } },
  })

describe('AnswerItem', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  // ─── 展開 ────────────────────────────────────────────────────

  it('チェックしている場合、評価の選択肢を表示する', () => {
    renderAnswerItem({ checked: true })
    expect(screen.getByRole('radiogroup', { name: 'ツールA の評価' })).toBeInTheDocument()
  })

  it('チェックしていない場合、評価の選択肢を表示しない', () => {
    renderAnswerItem()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('チェックボックスの状態が checked と対応する', () => {
    renderAnswerItem({ checked: true })
    expect(screen.getByRole('checkbox', { name: 'ツールA' })).toBeChecked()
  })

  it('選択肢を尺度の段階の数だけ表示し、アクセシブル名に段階の説明を含める', () => {
    renderAnswerItem({ checked: true })

    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual([
      '評価 1: 低い',
      '評価 2: やや低い',
      '評価 3: ふつう',
      '評価 4: やや高い',
      '評価 5: 高い',
    ])
  })

  // ─── 入力 ────────────────────────────────────────────────────

  it('チェックボックスを押すと update:checked を発行する', async () => {
    const user = userEvent.setup()
    const { emitted } = renderAnswerItem()

    await user.click(screen.getByRole('checkbox', { name: 'ツールA' }))

    expect(emitted()['update:checked']).toEqual([[true]])
  })

  it('評価を選ぶと、数値で update:value を発行する', async () => {
    const user = userEvent.setup()
    const { emitted } = renderAnswerItem({ checked: true })

    await user.click(screen.getByRole('radio', { name: '評価 4: やや高い' }))

    expect(emitted()['update:value']).toEqual([[4]])
  })

  it('選んだ評価が選択状態になる', () => {
    renderAnswerItem({ checked: true, value: 2 })
    expect(screen.getByRole('radio', { name: '評価 2: やや低い' })).toBeChecked()
  })

  // ─── 警告 ────────────────────────────────────────────────────

  it('invalid の場合、尺度の名前を含む警告を表示する', () => {
    renderAnswerItem({ checked: true, invalid: true })
    expect(screen.getByText(WARNING_TEXT)).toBeInTheDocument()
  })

  it('invalid でない場合、評価が未選択でも警告を表示しない', () => {
    renderAnswerItem({ checked: true })
    expect(screen.queryByText(WARNING_TEXT)).not.toBeInTheDocument()
  })

  it('警告は role="alert" を持たない（読み上げは ValidationAlert に任せる）', () => {
    renderAnswerItem({ checked: true, invalid: true })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
