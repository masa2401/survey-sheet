import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { fetchDefinition } from '@/utils/api'

vi.mock('@/utils/api', () => ({ fetchDefinition: vi.fn() }))

// 読み込んだ値はモジュールの変数に残るため、テストごとにモジュールを再読み込みする
const importFresh = () => import('./definition')

describe('definition', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('読み込む前は null を返す', async () => {
    const { getDefinition } = await importFresh()

    expect(getDefinition()).toBeNull()
  })

  it('読み込みに成功した場合、応答を返す', async () => {
    vi.mocked(fetchDefinition).mockResolvedValue(testDefinition)
    const { getDefinition, loadDefinition } = await importFresh()

    await loadDefinition()

    expect(getDefinition()).toEqual(testDefinition)
  })

  it('読み込みに失敗した場合、null を返す', async () => {
    vi.mocked(fetchDefinition).mockResolvedValue(null)
    const { getDefinition, loadDefinition } = await importFresh()

    await loadDefinition()

    expect(getDefinition()).toBeNull()
  })
})
