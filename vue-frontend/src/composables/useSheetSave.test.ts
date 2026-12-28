import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { itemKey, useAnswerStore } from '@/stores/useAnswerStore'
import { testDefinition } from '@/testing/definition'
import type { SaveSheetRequest } from '@/types'
import type { PostSheetResult } from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { restartWithNewVersion } from '@/utils/versionCheck'

import { useSheetSave } from './useSheetSave'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))
vi.mock('@/utils/versionCheck', () => ({ restartWithNewVersion: vi.fn() }))

type Saved = { id: string }
const SUCCESS: PostSheetResult<Saved> = { status: 'success', data: { id: 'sheet-1' } }

describe('useSheetSave', () => {
  const onSave = vi.fn()
  const onSaved = vi.fn()
  const send = vi.fn<(request: SaveSheetRequest) => Promise<PostSheetResult<Saved>>>()

  beforeEach(() => {
    onSave.mockReset()
    onSaved.mockReset()
    send.mockReset().mockResolvedValue(SUCCESS)
    vi.mocked(restartWithNewVersion).mockReset()
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
    setActivePinia(createPinia())
    const store = useAnswerStore()
    store.setUserName('山田')
    store.setItemChecked(itemKey('common', 1, 1), true)
    store.setItemValue(itemKey('common', 1, 1), 3)
  })

  const save = () => useSheetSave({ onSave, onSaved })(send)

  it('ストアの回答を送信し、応答を返す', async () => {
    const store = useAnswerStore()

    expect(await save()).toEqual({ id: 'sheet-1' })

    expect(send).toHaveBeenCalledExactlyOnceWith({
      idempotencyKey: store.idempotencyKey,
      version: 'test-version',
      userName: '山田',
      groups: [{ id: 'common', questions: [{ id: 1, items: [{ id: 1, value: 3 }] }] }],
    })
    expect(onSaved).toHaveBeenCalledOnce()
  })

  it('onSave で確定した名前を送信する', async () => {
    onSave.mockImplementation(() => useAnswerStore().setUserName('山田太郎'))

    await save()

    expect(send.mock.calls[0]![0].userName).toBe('山田太郎')
  })

  it('続けて保存しても、回答が変わらない場合は同じ冪等キーを送信する', async () => {
    await save()
    await save()

    const keys = send.mock.calls.map(([request]) => request.idempotencyKey)
    expect(keys[1]).toBe(keys[0])
  })

  it('失敗した場合、null を返し、onSaved を呼ばない', async () => {
    send.mockResolvedValue({ status: 'error' })

    expect(await save()).toBeNull()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('冪等キーが競合した場合、作り直して1回だけ再送信する', async () => {
    send.mockResolvedValueOnce({ status: 'keyConflict' })

    expect(await save()).toEqual({ id: 'sheet-1' })

    const keys = send.mock.calls.map(([request]) => request.idempotencyKey)
    expect(keys).toHaveLength(2)
    expect(keys[1]).not.toBe(keys[0])
    expect(keys[1]).toBe(useAnswerStore().idempotencyKey)
  })

  it('再送信しても競合する場合、それ以上送信せずに失敗とする', async () => {
    send.mockResolvedValue({ status: 'keyConflict' })

    expect(await save()).toBeNull()
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('応答を待つ間に回答が変わった場合、変更前の回答の応答を使わない', async () => {
    send.mockImplementation(async () => {
      useAnswerStore().setItemValue(itemKey('common', 1, 1), 5)
      return SUCCESS
    })

    expect(await save()).toBeNull()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('バージョンが異なる場合、新しい定義で再読み込みし、終わるまで応答を返さない', async () => {
    send.mockResolvedValue({ status: 'versionMismatch' })
    const settled = vi.fn()

    void save().then(settled)

    await vi.waitFor(() => expect(restartWithNewVersion).toHaveBeenCalledOnce())
    await Promise.resolve()
    expect(settled).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
