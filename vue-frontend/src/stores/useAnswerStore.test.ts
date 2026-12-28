import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

import { itemKey, useAnswerStore } from './useAnswerStore'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const COMMON_ITEM = itemKey('common', 1, 1)
const FIRST_ITEM = itemKey('first', 1, 1)

describe('useAnswerStore', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    setActivePinia(createPinia())
  })

  describe('初期状態', () => {
    it('名前と回答は空で、バージョンは現在の定義と同じになる', () => {
      const store = useAnswerStore()

      expect(store.userName).toBe('')
      expect(store.selectedGroupIds).toEqual([])
      expect(store.checkedItems).toEqual({})
      expect(store.version).toBe('test-version')
      expect(store.hasAnswers).toBe(false)
    })

    it('冪等キーは UUID v4 の形式になる', () => {
      expect(useAnswerStore().idempotencyKey).toMatch(UUID_V4)
    })
  })

  describe('itemKey', () => {
    it('グループ・設問・項目の識別子を連結する', () => {
      expect(itemKey('first', 2, 3)).toBe('first:2:3')
    })
  })

  describe('setGroupSelected', () => {
    it('選ぶと一覧に追加し、外すと一覧から削除する', () => {
      const store = useAnswerStore()

      store.setGroupSelected('first', true)
      store.setGroupSelected('second', true)
      expect(store.selectedGroupIds).toEqual(['first', 'second'])

      store.setGroupSelected('first', false)
      expect(store.selectedGroupIds).toEqual(['second'])
    })

    it('外したグループの項目だけを削除する', () => {
      const store = useAnswerStore()
      store.setGroupSelected('first', true)
      store.setItemChecked(FIRST_ITEM, true)
      store.setItemChecked(COMMON_ITEM, true)

      store.setGroupSelected('first', false)

      expect(store.checkedItems).toEqual({ [COMMON_ITEM]: null })
    })

    it('冪等キーを作り直す', () => {
      const store = useAnswerStore()
      const before = store.idempotencyKey

      store.setGroupSelected('first', true)

      expect(store.idempotencyKey).not.toBe(before)
    })
  })

  describe('setItemChecked', () => {
    it('チェックすると、評価が未選択（null）の項目として追加する', () => {
      const store = useAnswerStore()

      store.setItemChecked(COMMON_ITEM, true)

      expect(store.checkedItems).toEqual({ [COMMON_ITEM]: null })
      expect(store.hasAnswers).toBe(true)
    })

    it('チェック済みの項目をもう一度チェックしても、評価を維持する', () => {
      const store = useAnswerStore()
      store.setItemChecked(COMMON_ITEM, true)
      store.setItemValue(COMMON_ITEM, 3)

      store.setItemChecked(COMMON_ITEM, true)

      expect(store.checkedItems[COMMON_ITEM]).toBe(3)
    })

    it('チェックを外すと、その項目を削除する', () => {
      const store = useAnswerStore()
      store.setItemChecked(COMMON_ITEM, true)

      store.setItemChecked(COMMON_ITEM, false)

      expect(store.checkedItems).toEqual({})
      expect(store.hasAnswers).toBe(false)
    })

    it('冪等キーを作り直す', () => {
      const store = useAnswerStore()
      const before = store.idempotencyKey

      store.setItemChecked(COMMON_ITEM, true)

      expect(store.idempotencyKey).not.toBe(before)
    })
  })

  describe('setItemValue', () => {
    it('チェックした項目に評価を設定し、冪等キーを作り直す', () => {
      const store = useAnswerStore()
      store.setItemChecked(COMMON_ITEM, true)
      const before = store.idempotencyKey

      store.setItemValue(COMMON_ITEM, 5)

      expect(store.checkedItems[COMMON_ITEM]).toBe(5)
      expect(store.idempotencyKey).not.toBe(before)
    })

    it.each([0, 6, 2.5])('範囲外の値（%s）は受け付けない', (value) => {
      const store = useAnswerStore()
      store.setItemChecked(COMMON_ITEM, true)
      const before = store.idempotencyKey

      store.setItemValue(COMMON_ITEM, value)

      expect(store.checkedItems[COMMON_ITEM]).toBeNull()
      expect(store.idempotencyKey).toBe(before)
    })

    it('チェックしていない項目には評価を設定しない', () => {
      const store = useAnswerStore()

      store.setItemValue(COMMON_ITEM, 3)

      expect(store.checkedItems).toEqual({})
    })
  })

  describe('resetAll', () => {
    it('名前を含めてすべて初期値に戻し、バージョンを現在の定義に合わせて、冪等キーを作り直す', () => {
      const store = useAnswerStore()
      store.setUserName('山田')
      store.setGroupSelected('first', true)
      store.setItemChecked(FIRST_ITEM, true)
      store.version = 'old-version'
      const before = store.idempotencyKey

      store.resetAll()

      expect(store.userName).toBe('')
      expect(store.selectedGroupIds).toEqual([])
      expect(store.checkedItems).toEqual({})
      expect(store.version).toBe('test-version')
      expect(store.idempotencyKey).not.toBe(before)
    })
  })
})
