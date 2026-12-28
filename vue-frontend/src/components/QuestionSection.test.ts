import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import type { Question } from '@/types'
import { getDefinition } from '@/utils/definition'

import QuestionSection from './QuestionSection.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const QUESTION = testDefinition.survey.groups[0]!.questions[0] as Question

const TOOL_A = itemKey('common', 1, 1)
const TOOL_B = itemKey('common', 1, 2)

const WARNING_TEXT = '評価を選択してください'

const renderSection = (props: { questionNumber?: number; invalidItemIds?: number[] } = {}) =>
  render(QuestionSection, {
    props: { groupId: 'common', question: QUESTION, questionNumber: 1, ...props },
    global: { stubs: { 'font-awesome-icon': true } },
  })

describe('QuestionSection', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    setActivePinia(createPinia())
  })

  it('Q 番号付きの見出しと、回答方法の案内を表示する', () => {
    renderSection({ questionNumber: 3 })

    expect(screen.getByRole('heading', { name: 'Q3. ツール' })).toBeInTheDocument()
    expect(screen.getByText('使ったことのあるツールを選んでください。')).toBeInTheDocument()
  })

  it('項目の数だけ、チェックボックスを表示する', () => {
    renderSection()

    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.getByRole('checkbox', { name: 'ツールA' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'ツールB' })).toBeInTheDocument()
  })

  it('チェックと評価を、ストアに直接書き込む', async () => {
    const user = userEvent.setup()
    renderSection()
    const store = useAnswerStore()

    await user.click(screen.getByRole('checkbox', { name: 'ツールA' }))
    await user.click(screen.getByRole('radio', { name: '評価 5: 高い' }))

    expect(store.checkedItems).toEqual({ [TOOL_A]: 5 })
  })

  it('ストアのチェックと評価を、各項目に反映する', () => {
    const store = useAnswerStore()
    store.setItemChecked(TOOL_B, true)
    store.setItemValue(TOOL_B, 2)
    renderSection()

    expect(screen.getByRole('checkbox', { name: 'ツールB' })).toBeChecked()
    expect(screen.getByRole('radio', { name: '評価 2: やや低い' })).toBeChecked()
  })

  it('送信時にエラーになった項目のうち、現在も評価が未選択のものだけに警告を表示する', () => {
    const store = useAnswerStore()
    store.setItemChecked(TOOL_A, true)
    store.setItemChecked(TOOL_B, true)
    store.setItemValue(TOOL_B, 3)
    renderSection({ invalidItemIds: [1, 2] })

    expect(screen.getAllByText(WARNING_TEXT)).toHaveLength(1)
  })

  it('送信時にエラーになった項目が無い場合、評価が未選択でも警告を表示しない', () => {
    useAnswerStore().setItemChecked(TOOL_A, true)
    renderSection()

    expect(screen.queryByText(WARNING_TEXT)).not.toBeInTheDocument()
  })
})
