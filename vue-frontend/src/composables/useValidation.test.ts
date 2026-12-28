import { computed } from 'vue'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import type { Group } from '@/types'
import { getDefinition } from '@/utils/definition'

import { useValidation } from './useValidation'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const [COMMON, FIRST] = testDefinition.survey.groups as [Group, Group, Group]

const TOOL_A = itemKey('common', 1, 1)
const TOOL_B = itemKey('common', 1, 2)
const LANGUAGE_A = itemKey('first', 1, 1)

const setup = (groups: Group[] = [COMMON, FIRST]) => {
  const store = useAnswerStore()
  const validation = useValidation(computed(() => groups))
  return { store, ...validation }
}

describe('useValidation', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    setActivePinia(createPinia())
  })

  it('初期状態ではエラーが無く、送信もしていない', () => {
    const { validationErrors, hasAttemptedSubmit, isSubmitDisabled } = setup()

    expect(validationErrors.value).toEqual([])
    expect(hasAttemptedSubmit.value).toBe(false)
    expect(isSubmitDisabled.value).toBe(false)
  })

  it('チェックして評価を選んだ項目だけの場合、エラーにならない', () => {
    const { store, validate, validationErrors } = setup()
    store.setItemChecked(TOOL_A, true)
    store.setItemValue(TOOL_A, 3)

    expect(validate()).toBe(true)
    expect(validationErrors.value).toEqual([])
  })

  it('チェックして評価が未選択の項目は、グループ名と設問の見出しを含むエラーになる', () => {
    const { store, validate, validationErrors, hasAttemptedSubmit } = setup()
    store.setItemChecked(TOOL_A, true)

    expect(validate()).toBe(false)
    expect(hasAttemptedSubmit.value).toBe(true)
    expect(validationErrors.value).toEqual([{ groupLabel: '共通', questionTitle: 'ツール' }])
  })

  it('表示していないグループの項目は、検証しない', () => {
    const { store, validate } = setup([COMMON])
    store.setItemChecked(LANGUAGE_A, true)

    expect(validate()).toBe(true)
  })

  it('送信後に評価を選ぶと、エラーがその場で消え、送信ボタンも押せるようになる', () => {
    const { store, validate, validationErrors, isSubmitDisabled } = setup()
    store.setItemChecked(TOOL_A, true)
    validate()
    expect(isSubmitDisabled.value).toBe(true)

    store.setItemValue(TOOL_A, 4)

    expect(validationErrors.value).toEqual([])
    expect(isSubmitDisabled.value).toBe(false)
  })

  it('送信後に新しくチェックした項目は、次の送信までエラーに追加しない', () => {
    const { store, validate, validationErrors } = setup()
    store.setItemChecked(TOOL_A, true)
    validate()

    store.setItemChecked(TOOL_B, true)

    expect(validationErrors.value).toHaveLength(1)
  })

  it('エラーになった項目のチェックを外すとエラーが消え、再度チェックすると再び表示される', () => {
    const { store, validate, validationErrors } = setup()
    store.setItemChecked(TOOL_A, true)
    validate()

    store.setItemChecked(TOOL_A, false)
    expect(validationErrors.value).toEqual([])

    store.setItemChecked(TOOL_A, true)
    expect(validationErrors.value).toHaveLength(1)
  })

  describe('getInvalidItemIds', () => {
    it('送信前は空', () => {
      const { store, getInvalidItemIds } = setup()
      store.setItemChecked(TOOL_A, true)

      expect(getInvalidItemIds('common', 1)).toEqual([])
    })

    it('送信時に未完成だった項目の番号を、指定した設問の分だけ返す', () => {
      const { store, validate, getInvalidItemIds } = setup()
      store.setItemChecked(TOOL_B, true)
      store.setItemChecked(LANGUAGE_A, true)
      validate()

      expect(getInvalidItemIds('common', 1)).toEqual([2])
      expect(getInvalidItemIds('first', 1)).toEqual([1])
    })

    it('評価を選んだ後も、送信時に未完成だった項目の番号を返し続ける', () => {
      const { store, validate, getInvalidItemIds } = setup()
      store.setItemChecked(TOOL_A, true)
      validate()

      store.setItemValue(TOOL_A, 2)

      expect(getInvalidItemIds('common', 1)).toEqual([1])
    })
  })
})
