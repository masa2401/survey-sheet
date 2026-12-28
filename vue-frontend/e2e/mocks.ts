import type { Page, Route } from '@playwright/test'

import { testDefinition } from '@/testing/definition'
import type { PreviewSheetRequest, SheetGroup, SheetRequestGroup } from '@/types'

const SHEET_ID = '7b9d2c14-0a5f-4e63-8f31-c2a6d4e8b095'

export const SHARED_PAGE = `/#/result?id=${SHEET_ID}`
export const SHARE_URL = `https://survey.example.com${SHARED_PAGE}`
export const CSV_PATH = `/api/sheets/${SHEET_ID}/csv`
export const PDF_PATH = `/api/sheets/${SHEET_ID}/pdf`

const fulfillProblem = (
  route: Route,
  status: number,
  problem: { type: string; expiryDays?: number },
): Promise<void> =>
  route.fulfill({
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ status, ...problem }),
  })

/** バックエンドは、ファイルの URL をオリジン付きで返す */
const toUrl = (route: Route, path: string): string => new URL(path, route.request().url()).href

const fulfillFile = (route: Route, fileName: string): Promise<void> =>
  route.fulfill({
    contentType: 'application/octet-stream',
    headers: { 'Content-Disposition': `attachment; filename="${fileName}"` },
    body: 'test',
  })

// ─── 全テスト共通 ──────────────────────────────────────

const byId = <T extends { id: string | number }>(list: T[], id: T['id']): T =>
  list.find((entry) => entry.id === id)!

const toSheetGroups = (groups: SheetRequestGroup[]): SheetGroup[] =>
  groups.map((group) => {
    const { label, questions } = byId(testDefinition.survey.groups, group.id)
    return {
      id: group.id,
      label,
      questions: group.questions.map((question) => {
        const { title, items } = byId(questions, question.id)
        return {
          id: question.id,
          title,
          items: question.items.map((item) => ({ ...item, label: byId(items, item.id).label })),
        }
      }),
    }
  })

/** 定義・アイコン・結果のプレビューのモック。`fixture.ts` が全テストに適用する */
export const mockCommonApi = async (page: Page): Promise<void> => {
  // モックしていない API がローカルのバックエンドに届くと、CI と結果が変わる
  await page.route(
    ({ pathname }) => pathname.startsWith('/api/'),
    (route) => route.abort(),
  )
  await page.route('**/api/survey', (route) => route.fulfill({ json: testDefinition }))
  await page.route('**/api/icons/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1H0z"/></svg>',
    }),
  )
  await page.route('**/api/sheets/preview', (route) => {
    const { groups } = route.request().postDataJSON() as PreviewSheetRequest
    return route.fulfill({ json: { groups: toSheetGroups(groups) } })
  })
}

// ─── 保存と出力 ────────────────────────────────────────

export const mockShare = (page: Page): Promise<unknown> =>
  page.route('**/api/sheets/share', (route) =>
    route.fulfill({ json: { id: SHEET_ID, shareUrl: SHARE_URL } }),
  )

export const mockShareFailure = (page: Page): Promise<unknown> =>
  page.route('**/api/sheets/share', (route) => route.fulfill({ status: 500 }))

export const mockCsv = async (page: Page): Promise<void> => {
  await page.route('**/api/sheets/csv', (route) =>
    route.fulfill({ json: { id: SHEET_ID, downloadUrl: toUrl(route, CSV_PATH) } }),
  )
  await page.route(CSV_PATH, (route) => fulfillFile(route, 'test.csv'))
}

type PdfStatus = 'generating' | 'ready' | 'failed'

/** 生成の状態は、リクエストのたびに `statuses` の先頭から順に返す。末尾に達した後は、最後の値を返し続ける */
export const mockPdf = async (page: Page, statuses: PdfStatus[]): Promise<void> => {
  let count = 0
  await page.route('**/api/sheets/pdf', (route) =>
    route.fulfill({ status: 202, json: { id: SHEET_ID, downloadUrl: toUrl(route, PDF_PATH) } }),
  )
  await page.route(`${PDF_PATH}/status`, (route) => {
    const status = statuses[Math.min(count, statuses.length - 1)]
    count++
    return route.fulfill({ json: { status } })
  })
  await page.route(PDF_PATH, (route) => fulfillFile(route, 'test.pdf'))
}

// ─── 共有リンク ────────────────────────────────────────

const SHEET_PATH = `/api/sheets/${SHEET_ID}`

export const mockSharedSheet = (
  page: Page,
  sheet: { userName: string; groups: SheetGroup[] },
): Promise<unknown> => page.route(SHEET_PATH, (route) => route.fulfill({ json: sheet }))

export const mockExpiredSheet = (page: Page, expiryDays: number): Promise<unknown> =>
  page.route(SHEET_PATH, (route) =>
    fulfillProblem(route, 410, { type: '/problems/sheet-expired', expiryDays }),
  )

export const mockMissingSheet = (page: Page): Promise<unknown> =>
  page.route(SHEET_PATH, (route) =>
    fulfillProblem(route, 404, { type: '/problems/sheet-not-found' }),
  )
