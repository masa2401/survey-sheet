import { render } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchPdfStatus, requestPdf } from '@/utils/api'

import { type UsePdfStatusReturn, usePdfStatus } from './usePdfStatus'

vi.mock('@/utils/api', () => ({ fetchPdfStatus: vi.fn(), requestPdf: vi.fn() }))

const FAST_INTERVAL_MS = 2_000
const SLOW_INTERVAL_MS = 5_000
const SLOW_THRESHOLD_MS = 20_000
const TIMEOUT_MS = 60_000
const READY_DISPLAY_MS = 2_000

const SHEET = { id: 'sheet-1', downloadUrl: '/api/sheets/sheet-1/pdf' }

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms)

describe('usePdfStatus', () => {
  const save = vi.fn()
  const onReady = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    save.mockReset().mockResolvedValue(SHEET)
    onReady.mockReset()
    vi.mocked(fetchPdfStatus).mockReset().mockResolvedValue('generating')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // `onUnmounted` でクリーンアップを登録するため、コンポーネントの setup の中で呼ぶ
  const mountPdfStatus = () => {
    let api!: UsePdfStatusReturn
    const { unmount } = render({
      setup() {
        api = usePdfStatus(save, onReady)
        return () => null
      },
    })
    return { unmount, ...api }
  }

  /** PDF の生成をリクエストし、最初の状態の確認が完了するまで進める */
  const mountAndRequest = async () => {
    const pdf = mountPdfStatus()
    void pdf.request()
    await advance(0)
    return pdf
  }

  // ─── 開始 ─────────────────────────────────────────────────────

  it('リクエストするまでは、保存も状態の確認もしない', async () => {
    const { state } = mountPdfStatus()
    await advance(FAST_INTERVAL_MS)

    expect(state.value).toBe('idle')
    expect(save).not.toHaveBeenCalled()
    expect(fetchPdfStatus).not.toHaveBeenCalled()
  })

  it('リクエストするとすぐに generating になり、保存の完了後は待たずに状態を確認する', async () => {
    const { state, request } = mountPdfStatus()

    void request()
    expect(state.value).toBe('generating')
    expect(save).toHaveBeenCalledExactlyOnceWith(requestPdf)

    await advance(0)
    expect(fetchPdfStatus).toHaveBeenCalledExactlyOnceWith('sheet-1')
  })

  it('保存に失敗した場合、error になり、状態は確認しない', async () => {
    save.mockResolvedValue(null)
    const { state } = await mountAndRequest()

    expect(state.value).toBe('error')
    expect(fetchPdfStatus).not.toHaveBeenCalled()
  })

  it('処理中に再度リクエストしても、最初からやり直さない', async () => {
    const { request, progress } = await mountAndRequest()
    await advance(SLOW_THRESHOLD_MS / 2)

    void request()
    await advance(0)

    expect(save).toHaveBeenCalledOnce()
    expect(progress.value).toBe(50)
  })

  // ─── 完了 ─────────────────────────────────────────────────────

  it('生成が完了するとダウンロードを1回だけ開始し、2秒後に、再度リクエストできる状態へ戻る', async () => {
    vi.mocked(fetchPdfStatus).mockResolvedValue('ready')
    const { state, request } = await mountAndRequest()

    expect(state.value).toBe('ready')
    expect(onReady).toHaveBeenCalledExactlyOnceWith(SHEET.downloadUrl)

    await advance(READY_DISPLAY_MS)
    expect(state.value).toBe('idle')
    expect(fetchPdfStatus).toHaveBeenCalledOnce()

    void request()
    await advance(0)
    expect(save).toHaveBeenCalledTimes(2)
    expect(onReady).toHaveBeenCalledTimes(2)
  })

  it('すぐに生成が完了した場合、20秒を過ぎても slow や error に変わらない', async () => {
    vi.mocked(fetchPdfStatus).mockResolvedValue('ready')
    const { state } = await mountAndRequest()

    await advance(TIMEOUT_MS)

    expect(state.value).toBe('idle')
  })

  // ─── 待機中 ───────────────────────────────────────────────────

  it('generating の間は2秒ごとに状態を確認する', async () => {
    await mountAndRequest()

    await advance(FAST_INTERVAL_MS - 1)
    expect(fetchPdfStatus).toHaveBeenCalledTimes(1)

    await advance(1)
    expect(fetchPdfStatus).toHaveBeenCalledTimes(2)
  })

  it('進捗は、リクエストした時刻からの経過時間に応じて 0 から 100 まで進む', async () => {
    const { progress } = await mountAndRequest()
    expect(progress.value).toBe(0)

    await advance(SLOW_THRESHOLD_MS / 2)
    expect(progress.value).toBe(50)

    await advance(SLOW_THRESHOLD_MS)
    expect(progress.value).toBe(100)
  })

  it('20秒を過ぎると slow になり、5秒ごとの確認に変わる', async () => {
    const { state } = await mountAndRequest()
    await advance(SLOW_THRESHOLD_MS + FAST_INTERVAL_MS)
    expect(state.value).toBe('slow')
    const count = vi.mocked(fetchPdfStatus).mock.calls.length

    await advance(SLOW_INTERVAL_MS)

    expect(fetchPdfStatus).toHaveBeenCalledTimes(count + 1)
  })

  it('60秒を過ぎても完了しない場合、error になり、状態の確認をやめる', async () => {
    const { state } = await mountAndRequest()

    await advance(TIMEOUT_MS)
    expect(state.value).toBe('error')
    const count = vi.mocked(fetchPdfStatus).mock.calls.length

    await advance(TIMEOUT_MS)
    expect(fetchPdfStatus).toHaveBeenCalledTimes(count)
  })

  it('保存の応答が返らないままでも、60秒で error になる', async () => {
    save.mockReturnValue(new Promise(() => {}))
    const { state } = await mountAndRequest()

    await advance(TIMEOUT_MS)

    expect(state.value).toBe('error')
  })

  // ─── 失敗 ─────────────────────────────────────────────────────

  it('生成の失敗は1回で error になる', async () => {
    vi.mocked(fetchPdfStatus).mockResolvedValue('failed')
    const { state } = await mountAndRequest()

    expect(state.value).toBe('error')
  })

  it('一時的なエラーは、3回続くと error になる', async () => {
    vi.mocked(fetchPdfStatus).mockResolvedValue('unavailable')
    const { state } = await mountAndRequest()

    await advance(FAST_INTERVAL_MS)
    expect(state.value).toBe('generating')

    await advance(FAST_INTERVAL_MS)
    expect(state.value).toBe('error')
  })

  it('一時的なエラーが途切れた場合、回数を数え直す', async () => {
    vi.mocked(fetchPdfStatus)
      .mockResolvedValueOnce('unavailable')
      .mockResolvedValueOnce('unavailable')
      .mockResolvedValueOnce('generating')
      .mockResolvedValueOnce('unavailable')
      .mockResolvedValueOnce('unavailable')
      .mockResolvedValue('ready')
    const { state } = await mountAndRequest()

    await advance(FAST_INTERVAL_MS * 5)

    expect(state.value).toBe('ready')
  })

  it('失敗後に再度リクエストすると、保存からやり直し、進捗も 0 に戻る', async () => {
    const { state, progress, request } = await mountAndRequest()
    await advance(TIMEOUT_MS)
    expect(state.value).toBe('error')

    void request()
    await advance(0)

    expect(state.value).toBe('generating')
    expect(progress.value).toBe(0)
    expect(save).toHaveBeenCalledTimes(2)
  })

  // ─── 遅れて返った応答 ─────────────────────────────────────────

  it('タイムアウト後に返った応答では、ダウンロードを開始しない', async () => {
    let resolveStatus!: (status: 'ready') => void
    vi.mocked(fetchPdfStatus).mockReturnValue(
      new Promise((resolve) => {
        resolveStatus = resolve
      }),
    )
    const { state } = await mountAndRequest()
    await advance(TIMEOUT_MS)

    resolveStatus('ready')
    await advance(0)

    expect(state.value).toBe('error')
    expect(onReady).not.toHaveBeenCalled()
  })

  it('保存の完了を待つ間にページを離れた場合、状態を確認しない', async () => {
    let resolveSave!: (sheet: typeof SHEET) => void
    save.mockReturnValue(
      new Promise((resolve) => {
        resolveSave = resolve
      }),
    )
    const { unmount } = await mountAndRequest()

    unmount()
    resolveSave(SHEET)
    await advance(FAST_INTERVAL_MS)

    expect(fetchPdfStatus).not.toHaveBeenCalled()
  })

  it('ページを離れると、状態の確認も時間の計測も止まる', async () => {
    const { unmount } = await mountAndRequest()

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
