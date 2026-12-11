import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CATEGORY_MASTERS } from '@/data/questions'
import * as apiUtils from '@/utils/api'

import { useAnswerStore } from './useAnswerStore'

vi.mock('@/utils/api')

describe('useAnswerStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ─── 初期状態 ──────────────────────────────────────────────

  describe('初期状態', () => {
    it('userName が空文字で初期化される', () => {
      const store = useAnswerStore()
      expect(store.userName).toBe('')
    })

    it('マスターデータの数だけ selections が作られる', () => {
      const store = useAnswerStore()
      expect(store.selections).toHaveLength(CATEGORY_MASTERS.length)
    })

    it('isCheckedByDefault: true のカテゴリのみ isChecked: true になる', () => {
      const store = useAnswerStore()
      const checked = store.selections.filter((s) => s.isChecked)
      expect(checked).toHaveLength(1)
      expect(checked[0]!.categoryId).toBe(1)
    })
  })

  // ─── setUserName ──────────────────────────────────────────

  describe('setUserName', () => {
    it('userName が更新される', () => {
      const store = useAnswerStore()
      store.setUserName('山田太郎')
      expect(store.userName).toBe('山田太郎')
    })
  })

  // ─── setCategoryChecked ────────────────────────────────────

  describe('setCategoryChecked', () => {
    it('存在するカテゴリの isChecked が更新される', () => {
      const store = useAnswerStore()
      store.setCategoryChecked(2, true)
      expect(store.selections.find((s) => s.categoryId === 2)?.isChecked).toBe(true)
    })

    it('存在しないカテゴリIDを指定しても何も起きない', () => {
      const store = useAnswerStore()
      const before = JSON.stringify(store.selections)
      store.setCategoryChecked(999, true)
      expect(JSON.stringify(store.selections)).toBe(before)
    })

    it('チェックを外すと、そのカテゴリの回答（isChecked/value）がリセットされる', () => {
      const store = useAnswerStore()
      store.setAnswerSelection(1, 1, 1, { isChecked: true, value: 4 })

      store.setCategoryChecked(1, false)

      const answer = store.selections
        .find((s) => s.categoryId === 1)!
        .questions.find((q) => q.questionId === 1)!
        .answers.find((a) => a.answerId === 1)!
      expect(answer.isChecked).toBe(false)
      expect(answer.value).toBeUndefined()
    })

    it('あるカテゴリのチェックを外しても、他カテゴリの回答は影響を受けない', () => {
      const store = useAnswerStore()
      store.setCategoryChecked(2, true)
      store.setAnswerSelection(1, 1, 1, { isChecked: true, value: 5 })

      store.setCategoryChecked(2, false)

      const answer = store.selections
        .find((s) => s.categoryId === 1)!
        .questions.find((q) => q.questionId === 1)!
        .answers.find((a) => a.answerId === 1)!
      expect(answer.isChecked).toBe(true)
      expect(answer.value).toBe(5)
    })
  })

  // ─── hasAnswers ────────────────────────────────────────────

  describe('hasAnswers', () => {
    it('初期状態では false', () => {
      const store = useAnswerStore()
      expect(store.hasAnswers).toBe(false)
    })

    it('isChecked なカテゴリに回答があれば true', () => {
      const store = useAnswerStore()
      store.setAnswerSelection(1, 1, 1, { isChecked: true })
      expect(store.hasAnswers).toBe(true)
    })

    it('（不整合データ対策）isChecked: false のカテゴリに isChecked な回答が残っていても false', () => {
      const store = useAnswerStore()
      const target = store.selections.find((s) => s.categoryId === 2)!
      target.isChecked = false
      target.questions.forEach((q) => {
        q.answers.forEach((a) => {
          a.isChecked = true
        })
      })

      expect(store.hasAnswers).toBe(false)
    })
  })

  // ─── setAnswerSelection ────────────────────────────────────

  describe('setAnswerSelection', () => {
    it('存在する回答の isChecked / value が更新される', () => {
      const store = useAnswerStore()
      store.setAnswerSelection(1, 1, 1, { isChecked: true, value: 3 })
      const answer = store.selections
        .find((s) => s.categoryId === 1)!
        .questions.find((q) => q.questionId === 1)!
        .answers.find((a) => a.answerId === 1)!
      expect(answer.isChecked).toBe(true)
      expect(answer.value).toBe(3)
    })

    it('存在しない answerId を指定しても何も起きない', () => {
      const store = useAnswerStore()
      const before = JSON.stringify(store.selections)
      store.setAnswerSelection(1, 1, 999, { isChecked: true })
      expect(JSON.stringify(store.selections)).toBe(before)
    })

    it('存在しない categoryId / questionId を指定しても何も起きない', () => {
      const store = useAnswerStore()
      const before = JSON.stringify(store.selections)
      store.setAnswerSelection(999, 999, 1, { isChecked: true })
      expect(JSON.stringify(store.selections)).toBe(before)
    })
  })

  // ─── getSavedIdOrSave ───────────────────────────────────

  describe('getSavedIdOrSave', () => {
    it('未保存の場合は saveSheet を呼び、新しい ID を返す', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValue('new-id')
      const store = useAnswerStore()

      const id = await store.getSavedIdOrSave()

      expect(id).toBe('new-id')
      expect(apiUtils.saveSheet).toHaveBeenCalledOnce()
      expect(store.savedSheetId).toBe('new-id')
    })

    it('saveSheet が null を返す場合はエラーを throw する', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValue(null)
      const store = useAnswerStore()

      await expect(store.getSavedIdOrSave()).rejects.toThrow('保存に失敗しました')
    })

    it('内容が同じで検証済みの場合は saveSheet を呼ばず既存 ID を返す', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValue('existing-id')
      const store = useAnswerStore()

      await store.getSavedIdOrSave()
      vi.mocked(apiUtils.saveSheet).mockClear()

      const id = await store.getSavedIdOrSave()

      expect(id).toBe('existing-id')
      expect(apiUtils.saveSheet).not.toHaveBeenCalled()
    })

    it('内容が同じだが未検証の場合は fetchSheet で存在確認する', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValue('existing-id')
      const firstStore = useAnswerStore()
      await firstStore.getSavedIdOrSave()
      const persisted = {
        userName: firstStore.userName,
        selections: firstStore.selections,
        savedSheetId: firstStore.savedSheetId,
        savedDataSnapshot: firstStore.savedDataSnapshot,
      }

      setActivePinia(createPinia())
      const store = useAnswerStore()
      store.$patch(persisted)

      vi.mocked(apiUtils.fetchSheet).mockResolvedValue({
        status: 'success',
        data: { userName: '', selections: [] },
      })
      vi.mocked(apiUtils.saveSheet).mockClear()

      const id = await store.getSavedIdOrSave()

      expect(apiUtils.fetchSheet).toHaveBeenCalledWith('existing-id')
      expect(id).toBe('existing-id')
      expect(apiUtils.saveSheet).not.toHaveBeenCalled()
    })

    const restoreUnverifiedStore = async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValue('existing-id')
      const firstStore = useAnswerStore()
      await firstStore.getSavedIdOrSave()
      const persisted = {
        userName: firstStore.userName,
        selections: firstStore.selections,
        savedSheetId: firstStore.savedSheetId,
        savedDataSnapshot: firstStore.savedDataSnapshot,
      }

      setActivePinia(createPinia())
      const store = useAnswerStore()
      store.$patch(persisted)
      vi.mocked(apiUtils.saveSheet).mockClear()
      return store
    }

    it.each([[{ status: 'notfound' } as const], [{ status: 'expired', expiryDays: 5 } as const]])(
      '存在確認の結果が %o の場合は再度 saveSheet が呼ばれる',
      async (result) => {
        const store = await restoreUnverifiedStore()
        vi.mocked(apiUtils.fetchSheet).mockResolvedValue(result)
        vi.mocked(apiUtils.saveSheet).mockResolvedValueOnce('re-saved-id')

        const id = await store.getSavedIdOrSave()

        expect(apiUtils.saveSheet).toHaveBeenCalledOnce()
        expect(id).toBe('re-saved-id')
      },
    )

    it('存在確認が通信エラー等で失敗した場合は、保存し直さずに既存 ID を返し、次回あらためて確認する', async () => {
      const store = await restoreUnverifiedStore()
      vi.mocked(apiUtils.fetchSheet).mockResolvedValue({ status: 'error' })

      const id = await store.getSavedIdOrSave()

      expect(id).toBe('existing-id')
      expect(apiUtils.saveSheet).not.toHaveBeenCalled()

      await store.getSavedIdOrSave()

      expect(apiUtils.fetchSheet).toHaveBeenCalledTimes(2)
    })

    it('内容が変わっていれば savedSheetId があっても新規保存される', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValueOnce('id-before-change')
      const store = useAnswerStore()
      await store.getSavedIdOrSave()

      store.setAnswerSelection(1, 1, 1, { isChecked: true, value: 5 })
      vi.mocked(apiUtils.saveSheet).mockResolvedValueOnce('id-after-change')

      const id = await store.getSavedIdOrSave()

      expect(apiUtils.saveSheet).toHaveBeenCalledTimes(2)
      expect(id).toBe('id-after-change')
    })

    it('未チェックの回答の値だけが変わった場合は、保存し直さずに既存 ID を返す', async () => {
      vi.mocked(apiUtils.saveSheet).mockResolvedValueOnce('existing-id')
      const store = useAnswerStore()
      await store.getSavedIdOrSave()

      // チェックして習熟度を付けた後でチェックを外すと、値だけが残る（AnswerItem.vue の挙動）
      store.setAnswerSelection(1, 1, 1, { isChecked: true, value: 4 })
      store.setAnswerSelection(1, 1, 1, { isChecked: false })

      const id = await store.getSavedIdOrSave()

      expect(apiUtils.saveSheet).toHaveBeenCalledOnce()
      expect(id).toBe('existing-id')
    })

    it('保存中に重ねて呼ばれても saveSheet は1回だけ呼ばれ、同じ ID を返す', async () => {
      let resolveSave!: (id: string) => void
      vi.mocked(apiUtils.saveSheet).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSave = resolve
        }),
      )
      const store = useAnswerStore()

      const first = store.getSavedIdOrSave()
      const second = store.getSavedIdOrSave()
      resolveSave('new-id')

      expect(await first).toBe('new-id')
      expect(await second).toBe('new-id')
      expect(apiUtils.saveSheet).toHaveBeenCalledOnce()
    })

    it('保存中に内容が変わった場合は、前の保存が終わってから1回だけ保存し直す', async () => {
      let resolveSave!: (id: string) => void
      vi.mocked(apiUtils.saveSheet)
        .mockReturnValueOnce(
          new Promise((resolve) => {
            resolveSave = resolve
          }),
        )
        .mockResolvedValueOnce('id-after-change')
      const store = useAnswerStore()

      const first = store.getSavedIdOrSave()
      // 判定は前の呼び出しの完了を待ってから始まるため、1回目の保存が始まってから内容を変える
      await vi.waitFor(() => expect(apiUtils.saveSheet).toHaveBeenCalledOnce())
      store.setUserName('山田太郎')
      const second = store.getSavedIdOrSave()
      resolveSave('id-before-change')

      expect(await first).toBe('id-before-change')
      expect(await second).toBe('id-after-change')
      expect(apiUtils.saveSheet).toHaveBeenCalledTimes(2)
      expect(store.savedSheetId).toBe('id-after-change')
    })

    it('前の保存が失敗しても、次の呼び出しはあらためて保存を試みる', async () => {
      vi.mocked(apiUtils.saveSheet)
        .mockRejectedValueOnce(new Error('保存に失敗しました'))
        .mockResolvedValueOnce('retry-id')
      const store = useAnswerStore()

      const first = store.getSavedIdOrSave()
      const second = store.getSavedIdOrSave()

      await expect(first).rejects.toThrow('保存に失敗しました')
      expect(await second).toBe('retry-id')
      expect(apiUtils.saveSheet).toHaveBeenCalledTimes(2)
    })
  })
})
