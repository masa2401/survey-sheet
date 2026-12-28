import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import type { Definition } from '@/types'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

// 初期値に戻したことを示すフラグはモジュールの変数に残るため、テストごとにストアと一緒に再読み込みする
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

  it('保存されたバージョンが現在の定義と同じ場合、何も初期値に戻さない', async () => {
    const { store, checkVersion, wasReset } = await importFresh(testDefinition)
    store.setUserName('山田')

    checkVersion()

    expect(store.userName).toBe('山田')
    expect(wasReset()).toBe(false)
  })

  it('保存されたバージョンが現在の定義と異なる場合、名前を含めて初期値に戻し、フラグを設定する', async () => {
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

  it('使用中にバージョンが変わった場合、ページを再読み込みし、次の確認で初期値に戻す', async () => {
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

  it('clearReset を呼ぶと、フラグを解除する', async () => {
    const { store, checkVersion, wasReset, clearReset } = await importFresh(testDefinition)
    store.version = 'old-version'
    checkVersion()

    clearReset()

    expect(wasReset()).toBe(false)
  })

  it('定義の読み込みに失敗した場合、何もしない', async () => {
    const { store, checkVersion, wasReset } = await importFresh(null)
    store.setUserName('山田')
    store.version = 'old-version'

    checkVersion()

    expect(store.userName).toBe('山田')
    expect(wasReset()).toBe(false)
  })
})
