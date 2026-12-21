import { render, screen } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'

import type { ValidationError } from '@/types'

import ValidationAlert from './ValidationAlert.vue'

const renderValidationError = (errors: ValidationError[]) =>
  render(ValidationAlert, {
    props: { errors },
    global: { stubs: { 'font-awesome-icon': true } },
  })

describe('ValidationAlert', () => {
  it('errors が空のとき何も表示されない', () => {
    renderValidationError([])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('errors がある場合エラーメッセージが表示される', () => {
    renderValidationError([{ groupLabel: 'テスト', questionTitle: 'エラー' }])
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('入力エラー')).toBeInTheDocument()
  })

  it('同じカテゴリ・テキストのエラーは1件にグループ化される', () => {
    renderValidationError([
      { groupLabel: '共通', questionTitle: 'Q1' },
      { groupLabel: '共通', questionTitle: 'Q1' },
    ])
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('同じカテゴリでもテキストが異なれば別々に表示される', () => {
    renderValidationError([
      { groupLabel: '共通', questionTitle: 'Q1' },
      { groupLabel: '共通', questionTitle: 'Q2' },
    ])
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('グループ化された件数が表示される', () => {
    renderValidationError([
      { groupLabel: '共通', questionTitle: 'Q1' },
      { groupLabel: '共通', questionTitle: 'Q1' },
    ])
    expect(screen.getByRole('listitem')).toHaveTextContent('（2件）')
  })

  it('異なるカテゴリのエラーは別々に表示される', () => {
    renderValidationError([
      { groupLabel: '共通', questionTitle: 'Q1' },
      { groupLabel: 'エンジニア', questionTitle: 'Q1' },
    ])
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('questionTitle が指定されたエラーは補足テキストが表示される', () => {
    renderValidationError([{ groupLabel: 'テスト', questionTitle: 'データベース' }])
    expect(screen.getByText('データベース')).toBeInTheDocument()
  })

  it('questionTitle が無いエラーは補足テキストが表示されない', () => {
    renderValidationError([{ groupLabel: 'テスト' } as unknown as ValidationError])
    expect(screen.getByRole('listitem')).toHaveTextContent(/^テスト（1件）$/)
  })
})
