import type { LocationQuery } from 'vue-router'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { copyFromInput, getIdFromQuery } from './shareUtils'

describe('getIdFromQuery', () => {
  it('id の値を返す', () => {
    expect(getIdFromQuery({ id: 'sheet-1' })).toBe('sheet-1')
  })

  it('id が複数ある場合は先頭を返す', () => {
    expect(getIdFromQuery({ id: ['first', 'second'] })).toBe('first')
  })

  it.each<LocationQuery>([{}, { id: null }, { valid: 'x' }])(
    'id が無ければ null を返す（%o）',
    (query) => {
      expect(getIdFromQuery(query)).toBeNull()
    },
  )
})

describe('copyFromInput', () => {
  let input: HTMLInputElement
  const execCommand = vi.fn<(command: string) => boolean>()

  beforeEach(() => {
    input = document.createElement('input')
    input.value = 'https://example.com/#/result?id=1'
    document.body.append(input)
    // jsdom は execCommand を実装していない
    document.execCommand = execCommand
    execCommand.mockReset()
  })

  afterEach(() => {
    input.remove()
    vi.unstubAllGlobals()
  })

  const stubClipboard = (clipboard: unknown) => vi.stubGlobal('navigator', { clipboard })

  it('標準の方法でコピーできれば、それだけで終える', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard({ writeText })

    expect(await copyFromInput(input)).toBe(true)
    expect(writeText).toHaveBeenCalledExactlyOnceWith(input.value)
    expect(execCommand).not.toHaveBeenCalled()
  })

  it.each([
    ['HTTPS でなく、標準の方法が無い', undefined],
    ['標準の方法が断られた', { writeText: vi.fn().mockRejectedValue(new Error('denied')) }],
  ])('%s ときは、入力欄を選択してコピーする', async (_, clipboard) => {
    stubClipboard(clipboard)
    execCommand.mockImplementation(() => {
      expect(input).toHaveFocus()
      expect(input.selectionEnd).toBe(input.value.length)
      return true
    })

    expect(await copyFromInput(input)).toBe(true)
    expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy')
  })

  it('どちらの方法でもコピーできなければ false を返す', async () => {
    stubClipboard(undefined)
    execCommand.mockReturnValue(false)

    expect(await copyFromInput(input)).toBe(false)
  })
})
