import { type ComputedRef, type Ref, computed, onUnmounted, ref } from 'vue'

import { fetchPdfStatus, requestPdf } from '@/utils/api'

import type { SaveSheet } from './useSheetSave'

export type PdfState = 'idle' | 'generating' | 'slow' | 'ready' | 'error'

/**
 * 待ち時間を環境変数で上書きする。未設定・不正値なら既定値を使う。
 *
 * e2e は実時間で待つため、既定値のままだと1テストに数十秒かかる。
 * `playwright.config.ts` の `webServer.env` から短い値を渡して短縮する。
 */
const durationFromEnv = (raw: unknown, fallbackMs: number): number => {
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackMs
}

/** `generating` の間のポーリング間隔 */
const FAST_INTERVAL_MS = durationFromEnv(import.meta.env.VITE_PDF_FAST_INTERVAL_MS, 2_000)
/** `slow` に遷移した後のポーリング間隔 */
const SLOW_INTERVAL_MS = 5_000
/** この時間を超えると `slow` に遷移する。進捗バーが100%になる時間でもある */
const SLOW_THRESHOLD_MS = 20_000
/** 全体のタイムアウト。バックエンドが failed を返さないまま終わらない場合に備える */
const TIMEOUT_MS = 60_000
/** 進捗バーの更新間隔 */
const PROGRESS_TICK_MS = 200
/** 一時的なエラー（5xx・通信エラー）を許容する連続回数。この回数に達すると `error` に遷移する */
const MAX_UNAVAILABLE_COUNT = 3
/** `ready` を表示する時間。経過後は `idle` に戻し、再度押せるようにする */
const READY_DISPLAY_MS = 2_000

export interface UsePdfStatusReturn {
  state: Ref<PdfState>
  /** 0〜100。`SLOW_THRESHOLD_MS` を100%として経過時間から算出する */
  progress: ComputedRef<number>
  /** PDF の生成をリクエストする。失敗後の再試行にも使う。処理中と完了の表示中は何もしない */
  request: () => Promise<void>
}

/**
 * シートを保存して PDF の生成をリクエストし、完了するまで状態を確認する。完了すると `onReady` を1回呼ぶ。
 *
 * 進捗の実値は取得できないため、バーは経過時間ベースの目安として扱う。
 * 想定時間を超えた場合は `slow` に切り替えて文言で伝える。
 *
 * メニューを閉じても処理が続くよう、開閉に関係なくマウントされている `ShareMenu` で呼ぶこと。
 */
export const usePdfStatus = (
  save: SaveSheet,
  onReady: (downloadUrl: string) => void,
): UsePdfStatusReturn => {
  const state = ref<PdfState>('idle')
  const elapsedMs = ref<number>(0)

  let timers: ReturnType<typeof setTimeout>[] = []
  let tickTimer: ReturnType<typeof setInterval> | undefined
  /** タイムアウトやアンマウントの後に、遅れて返ってきた応答を無視するための世代番号 */
  let runToken = 0

  const progress = computed<number>(() =>
    Math.min(100, Math.round((elapsedMs.value / SLOW_THRESHOLD_MS) * 100)),
  )

  const stop = (): void => {
    runToken++
    timers.forEach(clearTimeout)
    timers = []
    clearInterval(tickTimer)
  }

  const after = (ms: number, action: () => void): void => {
    timers.push(setTimeout(action, ms))
  }

  const fail = (): void => {
    stop()
    state.value = 'error'
  }

  const finish = (downloadUrl: string): void => {
    stop()
    state.value = 'ready'
    after(READY_DISPLAY_MS, () => {
      state.value = 'idle'
    })
    onReady(downloadUrl)
  }

  const startClock = (): void => {
    const startedAt = Date.now()
    elapsedMs.value = 0
    tickTimer = setInterval(() => {
      elapsedMs.value = Date.now() - startedAt
    }, PROGRESS_TICK_MS)
    after(SLOW_THRESHOLD_MS, () => {
      state.value = 'slow'
    })
    after(TIMEOUT_MS, fail)
  }

  const poll = async (
    sheet: { id: string; downloadUrl: string },
    token: number,
    unavailableCount = 0,
  ): Promise<void> => {
    const status = await fetchPdfStatus(sheet.id)
    if (token !== runToken) return

    if (status === 'ready') {
      finish(sheet.downloadUrl)
      return
    }
    const count = status === 'unavailable' ? unavailableCount + 1 : 0
    if (status === 'failed' || count >= MAX_UNAVAILABLE_COUNT) {
      fail()
      return
    }
    after(state.value === 'slow' ? SLOW_INTERVAL_MS : FAST_INTERVAL_MS, () => {
      void poll(sheet, token, count)
    })
  }

  const request = async (): Promise<void> => {
    if (state.value !== 'idle' && state.value !== 'error') return
    stop()
    const token = runToken
    state.value = 'generating'
    startClock()

    const sheet = await save(requestPdf)
    if (token !== runToken) return
    if (!sheet) {
      fail()
      return
    }
    await poll(sheet, token)
  }

  onUnmounted(stop)

  return { state, progress, request }
}
