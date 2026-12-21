import { describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { testSheetGroups } from '@/testing/sheet'
import type { SaveSheetRequest } from '@/types'

import {
  fetchDefinition,
  fetchPdfStatus,
  fetchSheet,
  previewSheet,
  requestCsv,
  requestPdf,
  shareSheet,
} from './api'

const mockFetch = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body, { status }))

const mockProblem = (status: number, type: string, extra = {}) =>
  mockFetch({ type, status, ...extra }, status)

const mockNetworkError = () =>
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

/** プロキシなどが返す、JSON でないエラー */
const mockHtmlError = (status: number) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html></html>', { status }))

const REQUEST: SaveSheetRequest = {
  idempotencyKey: 'key-1',
  version: 'test-version',
  userName: '山田',
  groups: [{ id: 'common', questions: [{ id: 1, items: [{ id: 1, value: 3 }] }] }],
}

describe('fetchDefinition', () => {
  it('定義の API を相対のパスで呼び、応答をそのまま返す', async () => {
    const fetchSpy = mockFetch(testDefinition)

    expect(await fetchDefinition()).toEqual(testDefinition)
    expect(fetchSpy).toHaveBeenCalledWith('/api/survey')
  })

  it('応答が ok でない場合は null を返す', async () => {
    mockFetch({ title: 'Internal Server Error' }, 500)

    expect(await fetchDefinition()).toBeNull()
  })

  it('通信に失敗した場合は null を返す', async () => {
    mockNetworkError()

    expect(await fetchDefinition()).toBeNull()
  })
})

describe('シートを送る API', () => {
  it.each([
    ['previewSheet', previewSheet, '/api/sheets/preview'],
    ['shareSheet', shareSheet, '/api/sheets/share'],
    ['requestCsv', requestCsv, '/api/sheets/csv'],
    ['requestPdf', requestPdf, '/api/sheets/pdf'],
  ])('%s は %s に JSON で送り、応答をそのまま返す', async (_, send, path) => {
    const data = { id: 'sheet-1' }
    const fetchSpy = mockFetch(data)

    expect(await send(REQUEST)).toEqual({ status: 'success', data })
    expect(fetchSpy).toHaveBeenCalledWith(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(REQUEST),
    })
  })

  it('バージョンが違うエラーは versionMismatch を返す', async () => {
    mockProblem(409, '/problems/version-mismatch')
    expect(await shareSheet(REQUEST)).toEqual({ status: 'versionMismatch' })
  })

  it('冪等キーの食い違いのエラーは keyConflict を返す', async () => {
    mockProblem(422, '/problems/idempotency-key-conflict')
    expect(await shareSheet(REQUEST)).toEqual({ status: 'keyConflict' })
  })

  it('種類の無いエラーは、ステータスコードが同じでも error を返す', async () => {
    mockProblem(409, 'about:blank')
    expect(await shareSheet(REQUEST)).toEqual({ status: 'error' })
  })

  it('JSON でないエラーと通信のエラーは error を返す', async () => {
    mockHtmlError(502)
    expect(await shareSheet(REQUEST)).toEqual({ status: 'error' })

    mockNetworkError()
    expect(await shareSheet(REQUEST)).toEqual({ status: 'error' })
  })
})

describe('fetchSheet', () => {
  it('名前と文言つきの回答を返す', async () => {
    const fetchSpy = mockFetch({ userName: '山田', groups: testSheetGroups })

    expect(await fetchSheet('sheet-1')).toEqual({
      status: 'success',
      userName: '山田',
      groups: testSheetGroups,
    })
    expect(fetchSpy).toHaveBeenCalledWith('/api/sheets/sheet-1')
  })

  it('共有 URL の ID は、パスの区切りとして読まれないように送る', async () => {
    const fetchSpy = mockProblem(404, '/problems/sheet-not-found')

    await fetchSheet('../survey')

    expect(fetchSpy).toHaveBeenCalledWith('/api/sheets/..%2Fsurvey')
  })

  it('期限切れは expired と日数を返す', async () => {
    mockProblem(410, '/problems/sheet-expired', { expiryDays: 5 })
    expect(await fetchSheet('sheet-1')).toEqual({ status: 'expired', expiryDays: 5 })
  })

  it('シートが無いエラーは notFound を返す', async () => {
    mockProblem(404, '/problems/sheet-not-found')
    expect(await fetchSheet('sheet-1')).toEqual({ status: 'notFound' })
  })

  it('そのほかのエラーと通信のエラーは error を返す', async () => {
    mockHtmlError(404)
    expect(await fetchSheet('sheet-1')).toEqual({ status: 'error' })

    mockNetworkError()
    expect(await fetchSheet('sheet-1')).toEqual({ status: 'error' })
  })
})

describe('fetchPdfStatus', () => {
  it.each(['ready', 'generating', 'failed'] as const)('%s をそのまま返す', async (status) => {
    const fetchSpy = mockFetch({ status })

    expect(await fetchPdfStatus('sheet-1')).toBe(status)
    expect(fetchSpy).toHaveBeenCalledWith('/api/sheets/sheet-1/pdf/status')
  })

  it('4xx は、やり直しても変わらないので failed を返す', async () => {
    mockProblem(410, '/problems/sheet-expired', { expiryDays: 5 })
    expect(await fetchPdfStatus('sheet-1')).toBe('failed')
  })

  it('5xx と通信のエラーは unavailable を返す', async () => {
    mockHtmlError(503)
    expect(await fetchPdfStatus('sheet-1')).toBe('unavailable')

    mockNetworkError()
    expect(await fetchPdfStatus('sheet-1')).toBe('unavailable')
  })
})
