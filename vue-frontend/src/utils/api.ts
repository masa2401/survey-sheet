import type { Definition, PreviewSheetRequest, SaveSheetRequest, SheetGroup } from '@/types'

/** バックエンドがエラーに設定する種類（ProblemDetail の type）のうち、画面の動作を変えるもの */
const PROBLEM = {
  VERSION_MISMATCH: '/problems/version-mismatch',
  IDEMPOTENCY_KEY_CONFLICT: '/problems/idempotency-key-conflict',
  SHEET_EXPIRED: '/problems/sheet-expired',
  SHEET_NOT_FOUND: '/problems/sheet-not-found',
}

type Problem = { type?: string; expiryDays?: number }

const readProblem = async (res: Response): Promise<Problem> => {
  try {
    return (await res.json()) as Problem
  } catch {
    // バックエンドの前段のプロキシなどが、JSON 以外のエラーを返す場合がある
    return {}
  }
}

export type PostSheetResult<T> =
  | { status: 'success'; data: T }
  | { status: 'versionMismatch' }
  | { status: 'keyConflict' }
  | { status: 'error' }

const postSheet = async <T>(path: string, body: unknown): Promise<PostSheetResult<T>> => {
  try {
    const res = await fetch(`/api/sheets/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) return { status: 'success', data: (await res.json()) as T }
    const { type } = await readProblem(res)
    if (type === PROBLEM.VERSION_MISMATCH) return { status: 'versionMismatch' }
    if (type === PROBLEM.IDEMPOTENCY_KEY_CONFLICT) return { status: 'keyConflict' }
    return { status: 'error' }
  } catch {
    return { status: 'error' }
  }
}

export const fetchDefinition = async (): Promise<Definition | null> => {
  try {
    const res = await fetch('/api/survey')
    if (!res.ok) return null
    return (await res.json()) as Definition
  } catch {
    return null
  }
}

// ─── シート ──────────────────────────────────────────────

export const previewSheet = (request: PreviewSheetRequest) =>
  postSheet<{ groups: SheetGroup[] }>('preview', request)

export const shareSheet = (request: SaveSheetRequest) =>
  postSheet<{ id: string; shareUrl: string }>('share', request)

export const requestCsv = (request: SaveSheetRequest) =>
  postSheet<{ id: string; downloadUrl: string }>('csv', request)

export const requestPdf = (request: SaveSheetRequest) =>
  postSheet<{ id: string; downloadUrl: string }>('pdf', request)

export type FetchSheetResult =
  | { status: 'success'; userName: string; groups: SheetGroup[] }
  | { status: 'expired'; expiryDays: number }
  | { status: 'notFound' }
  | { status: 'error' }

export const fetchSheet = async (id: string): Promise<FetchSheetResult> => {
  try {
    const res = await fetch(`/api/sheets/${encodeURIComponent(id)}`)
    if (res.ok) {
      const { userName, groups } = (await res.json()) as { userName: string; groups: SheetGroup[] }
      return { status: 'success', userName, groups }
    }
    const { type, expiryDays } = await readProblem(res)
    if (type === PROBLEM.SHEET_EXPIRED && expiryDays !== undefined) {
      return { status: 'expired', expiryDays }
    }
    if (type === PROBLEM.SHEET_NOT_FOUND) return { status: 'notFound' }
    return { status: 'error' }
  } catch {
    return { status: 'error' }
  }
}

/** `unavailable` は、通信エラーと 5xx。一時的なエラーとみなし、状態の確認を続けてよい */
export type PdfStatus = 'ready' | 'generating' | 'failed' | 'unavailable'

export const fetchPdfStatus = async (id: string): Promise<PdfStatus> => {
  try {
    const res = await fetch(`/api/sheets/${encodeURIComponent(id)}/pdf/status`)
    if (!res.ok) return res.status >= 500 ? 'unavailable' : 'failed'
    const { status } = (await res.json()) as { status: 'ready' | 'generating' | 'failed' }
    return status
  } catch {
    return 'unavailable'
  }
}
