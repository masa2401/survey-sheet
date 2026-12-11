import { afterEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import type { SurveyState } from '@/types'

import {
  fetchDefinition,
  fetchPdfStatus,
  fetchSheet,
  isBackendEnabled,
  regeneratePdf,
  saveSheet,
} from './api'

const mockSurveyState: SurveyState = {
  userName: 'テストユーザー',
  selections: [
    {
      categoryId: 1,
      isChecked: true,
      questions: [
        {
          questionId: 1,
          answers: [{ answerId: 1, isChecked: true, value: 3 }],
        },
      ],
    },
  ],
}

describe('fetchDefinition', () => {
  it('定義の API を相対のパスで呼び、応答をそのまま返す', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(testDefinition))

    expect(await fetchDefinition()).toEqual(testDefinition)
    expect(fetchSpy).toHaveBeenCalledWith('/api/survey')
  })

  it('応答が ok でない場合は null を返す', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ title: 'Internal Server Error' }, { status: 500 }),
    )

    expect(await fetchDefinition()).toBeNull()
  })

  it('通信に失敗した場合は null を返す', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    expect(await fetchDefinition()).toBeNull()
  })
})

describe('isBackendEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('VITE_API_BASE_URL が設定されている場合は true を返す', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    expect(isBackendEnabled()).toBe(true)
  })

  it('VITE_API_BASE_URL が未設定の場合は false を返す', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    expect(isBackendEnabled()).toBe(false)
  })
})

describe('saveSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('バックエンド無効時は null を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const id = await saveSheet(mockSurveyState)
    expect(id).toBeNull()
  })

  it('保存成功時に ID を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'abc123' }), { status: 200 }),
    )
    const id = await saveSheet(mockSurveyState)
    expect(id).toBe('abc123')
  })

  it('レスポンスが ok でない場合はエラーを throw する', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 500 }))
    await expect(saveSheet(mockSurveyState)).rejects.toThrow('保存に失敗しました')
  })

  it('POST リクエストが送信される', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'abc123' }), { status: 200 }))
    await saveSheet(mockSurveyState)
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/sheets'),
      expect.objectContaining({ method: 'POST' }),
    )
  })
})

describe('fetchSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('バックエンド無効時は null を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const result = await fetchSheet('sheet-1')
    expect(result).toEqual({ status: 'error' })
  })

  it('取得成功時に status: success とデータを返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    const mockDto = {
      userName: 'テストユーザー',
      categories: [
        {
          categoryId: 1,
          questions: [{ questionId: 1, answers: [{ answerId: 1, value: 3 }] }],
        },
      ],
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockDto), { status: 200 }),
    )
    const result = await fetchSheet('sheet-1')
    expect(result).toMatchObject({ status: 'success', data: { userName: 'テストユーザー' } })
  })

  it('410 の場合は status: expired と expiryDays を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ expiryDays: 5 }), { status: 410 }),
    )
    const result = await fetchSheet('sheet-1')
    expect(result).toEqual({ status: 'expired', expiryDays: 5 })
  })

  it.each([400, 401, 403, 429, 500, 503])(
    '404 以外のエラーステータス（%i）の場合は status: error を返す',
    async (statusCode) => {
      vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: statusCode }))
      const result = await fetchSheet('sheet-1')
      expect(result).toEqual({ status: 'error' })
    },
  )

  it('ネットワークエラー時は null を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network Error'))
    const result = await fetchSheet('sheet-1')
    expect(result).toEqual({ status: 'error' })
  })
})

describe('fetchPdfStatus', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('バックエンド無効時はリトライできない失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'failed', retryable: false })
  })

  it('ready の場合は status と downloadUrl を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ready', downloadUrl: 'https://example.com/x.pdf' }), {
        status: 200,
      }),
    )
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'ready', downloadUrl: 'https://example.com/x.pdf' })
  })

  it('generating の場合は status のみ返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'generating' }), {
        status: 200,
      }),
    )
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'generating' })
  })

  it('4xx の場合はリトライできない失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }))
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'failed', retryable: false })
  })

  it('429 は 4xx としてリトライできない失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 429 }))
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'failed', retryable: false })
  })

  it('5xx の場合はリトライできる失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503 }))
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'failed', retryable: true })
  })

  it('ネットワークエラー時はリトライできる失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network Error'))
    const result = await fetchPdfStatus('abc123')
    expect(result).toEqual({ status: 'failed', retryable: true })
  })
})

describe('regeneratePdf', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('バックエンド無効時はリトライできない失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const result = await regeneratePdf('sheet-1')
    expect(result).toEqual({ status: 'failed', retryable: false })
  })

  it('レスポンスが ok の場合は accepted を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 202 }))
    const result = await regeneratePdf('sheet-1')
    expect(result).toEqual({ status: 'accepted' })
  })

  it('4xx の場合はリトライできない失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 429 }))
    const result = await regeneratePdf('sheet-1')
    expect(result).toEqual({ status: 'failed', retryable: false })
  })

  it('5xx の場合はリトライできる失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 502 }))
    const result = await regeneratePdf('sheet-1')
    expect(result).toEqual({ status: 'failed', retryable: true })
  })

  it('POST リクエストが送信される', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 202 }))
    await regeneratePdf('sheet-1')
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/pdf/sheet-1/regenerate'),
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('ネットワークエラー時はリトライできる失敗を返す', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network Error'))
    const result = await regeneratePdf('sheet-1')
    expect(result).toEqual({ status: 'failed', retryable: true })
  })
})
