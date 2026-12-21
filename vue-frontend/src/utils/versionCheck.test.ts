import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import type { Definition } from '@/types'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

// 戻したことの印はモジュールの変数に残るので、テストごとにストアと一緒に読み込み直す
const importFresh = async (definition: Definition | null) => {
  const { createPinia, setActivePinia } = await import('pinia')
  const { getDefinition } = await import('@/utils/definition')
  vi.mocked(getDefinition).mockReturnValue(definition)
  setActivePinia(createPinia())
  const { useAnswerStore } = await import('@/stores/useAnswerStore')
  const versionCheck = await import('./versionCheck')
  return { store: useAnswerStore(), ...versionCheck }
}

describe('versionCheck', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('保存してある版が今の版と同じなら、何も戻さない', async () => {
    const { store, checkVersion, wasReset } = await importFresh(testDefinition)
    store.setUserName('山田')

    checkVersion()

    expect(store.userName).toBe('山田')
    expect(wasReset()).toBe(false)
  })

  it('保存してある版が違えば、名前を含めて初期値に戻し、戻したことの印を立てる', async () => {
    const { store, checkVersion, wasReset } = await importFresh(testDefinition)
    store.setUserName('山田')
    store.setGroupSelected('first', true)
    store.version = 'old-version'

    checkVersion()

    expect(store.userName).toBe('')
    expect(store.selectedGroupIds).toEqual([])
    expect(store.version).toBe('test-version')
    expect(wasReset()).toBe(true)
  })

  it('使っている途中でバージョンが変わったら、ページを読み込み直し、次の確認で初期値に戻す', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const { store, checkVersion, wasReset, restartWithNewVersion } =
      await importFresh(testDefinition)
    store.setUserName('山田')

    restartWithNewVersion()
    vi.unstubAllGlobals()

    expect(reload).toHaveBeenCalledOnce()
    checkVersion()
    expect(store.userName).toBe('')
    expect(wasReset()).toBe(true)
  })

  it('印は clearReset で下ろせる', async () => {
    const { store, checkVersion, wasReset, clearReset } = await importFresh(testDefinition)
    store.version = 'old-version'
    checkVersion()

    clearReset()

    expect(wasReset()).toBe(false)
  })

  it('定義の読み込みに失敗したときは、何もしない', async () => {
    const { store, checkVersion, wasReset } = await importFresh(null)
    store.setUserName('山田')
    store.version = 'old-version'

    checkVersion()

    expect(store.userName).toBe('山田')
    expect(wasReset()).toBe(false)
  })
})
