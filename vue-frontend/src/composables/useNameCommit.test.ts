import { nextTick } from 'vue'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useNameCommit } from './useNameCommit'

describe('useNameCommit', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('初期値が空文字の場合は inputting から始まる', () => {
    const { phase } = useNameCommit('', { onCommit: vi.fn() })
    expect(phase.value).toBe('inputting')
  })

  it('初期値が既に入っている場合は locked から始まる（確定待ち・編集の段階を経ない）', () => {
    const onCommit = vi.fn()
    const { phase } = useNameCommit('山田太郎', { onCommit })
    expect(phase.value).toBe('locked')
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('空文字のままrequestCommitしても何も起きない（ゲスト継続）', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit } = useNameCommit('', { onCommit })
    draft.value = '   '
    requestCommit()
    expect(phase.value).toBe('inputting')
    vi.runAllTimers()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('非空でrequestCommit → confirming → 自動タイムアウトでeditableになりonCommitが呼ばれる', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 1000,
    })
    draft.value = '田中太郎'
    requestCommit()
    expect(phase.value).toBe('confirming')
    expect(onCommit).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)

    expect(phase.value).toBe('editable')
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('田中太郎')
  })

  it('confirming中に再フォーカス（cancelPendingCommit）すると inputting に戻り確定しない', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit, cancelPendingCommit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 1000,
    })
    draft.value = '田中太郎'
    requestCommit()
    expect(phase.value).toBe('confirming')

    cancelPendingCommit()
    expect(phase.value).toBe('inputting')

    vi.advanceTimersByTime(5000)
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('confirming中に入力値が変化すると自動的にキャンセルされinputtingに戻る', async () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 1000,
    })
    draft.value = '田中太郎'
    requestCommit()
    expect(phase.value).toBe('confirming')

    draft.value = '田中次郎'
    await nextTick()

    expect(phase.value).toBe('inputting')
    vi.advanceTimersByTime(5000)
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('editable状態は一定時間で自動的にlockedへ進む', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 100,
      editableWindowMs: 500,
    })
    draft.value = '田中太郎'
    requestCommit()
    vi.advanceTimersByTime(100)
    expect(phase.value).toBe('editable')

    vi.advanceTimersByTime(500)
    expect(phase.value).toBe('locked')
  })

  it('editable中にstartEditを使うとinputtingに戻れるが、次の確定ではeditableを経ずlockedに進む', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit, startEdit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 100,
      editableWindowMs: 500,
    })
    draft.value = '田中太郎'
    requestCommit()
    vi.advanceTimersByTime(100)
    expect(phase.value).toBe('editable')

    startEdit()
    expect(phase.value).toBe('inputting')

    draft.value = '田中次郎'
    requestCommit()
    vi.advanceTimersByTime(100)

    expect(phase.value).toBe('locked')
    expect(onCommit).toHaveBeenLastCalledWith('田中次郎')
    expect(onCommit).toHaveBeenCalledTimes(2)
  })

  it('locked状態でrequestCommitを呼んでも何も起きない', () => {
    const onCommit = vi.fn()
    const { phase, requestCommit } = useNameCommit('既に確定済み', { onCommit })
    expect(phase.value).toBe('locked')

    requestCommit()
    expect(phase.value).toBe('locked')
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('editable状態でstartEditを二重に使うことはできない', () => {
    const onCommit = vi.fn()
    const { phase, draft, requestCommit, startEdit } = useNameCommit('', {
      onCommit,
      confirmDelayMs: 100,
    })
    draft.value = '田中太郎'
    requestCommit()
    vi.advanceTimersByTime(100)
    expect(phase.value).toBe('editable')

    startEdit()
    expect(phase.value).toBe('inputting')

    startEdit()
    expect(phase.value).toBe('inputting')
  })

  it('先頭が記号の名前も確定できる', () => {
    const onCommit = vi.fn()
    const { draft, requestCommit } = useNameCommit('', { onCommit })
    draft.value = '=山田'

    requestCommit()
    vi.runAllTimers()

    expect(onCommit).toHaveBeenCalledExactlyOnceWith('=山田')
  })

  // ─── 保存に合わせた確定と固定 ──────────────────────────────────

  /** 一度確定し、「名前を編集する」で入力に戻した状態 */
  const startReediting = (onCommit = vi.fn()) => {
    const name = useNameCommit('', { onCommit })
    name.draft.value = '田中太郎'
    name.requestCommit()
    vi.advanceTimersByTime(2000)
    name.startEdit()
    return name
  }

  it('commitDraft は、確定待ちの名前を待たずに1回だけ確定する', () => {
    const onCommit = vi.fn()
    const { draft, requestCommit, commitDraft } = useNameCommit('', { onCommit })
    draft.value = '田中太郎'
    requestCommit()

    commitDraft()
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('田中太郎')

    vi.runAllTimers()
    expect(onCommit).toHaveBeenCalledOnce()
  })

  it('commitDraft は、編集に戻して入力中の名前も確定する', () => {
    const onCommit = vi.fn()
    const { draft, commitDraft } = startReediting(onCommit)
    draft.value = '田中次郎'

    commitDraft()

    expect(onCommit).toHaveBeenLastCalledWith('田中次郎')
  })

  it('commitDraft は、空欄の場合は何も確定しない', () => {
    const onCommit = vi.fn()
    const { draft, phase, commitDraft } = startReediting(onCommit)
    draft.value = ' '

    commitDraft()

    expect(onCommit).toHaveBeenCalledOnce()
    expect(phase.value).toBe('inputting')
  })

  it('lock は、再編集できる時間の途中でも固定する', () => {
    const { draft, phase, requestCommit, startEdit, lock } = useNameCommit('', {
      onCommit: vi.fn(),
    })
    draft.value = '田中太郎'
    requestCommit()
    vi.advanceTimersByTime(2000)
    expect(phase.value).toBe('editable')

    lock()
    startEdit()

    expect(phase.value).toBe('locked')
  })

  it('lock は、確定していない入力を最後に確定した名前に戻し、後から確定もしない', () => {
    const onCommit = vi.fn()
    const { draft, phase, requestCommit, lock } = startReediting(onCommit)
    draft.value = '書きかけ'
    requestCommit()

    lock()
    vi.runAllTimers()

    expect(draft.value).toBe('田中太郎')
    expect(phase.value).toBe('locked')
    expect(onCommit).toHaveBeenCalledOnce()
  })
})
