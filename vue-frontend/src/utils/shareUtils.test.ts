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
    'id が無い場合、null を返す（%o）',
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

  it('Clipboard API でコピーできた場合、execCommand は使わない', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard({ writeText })

    expect(await copyFromInput(input)).toBe(true)
    expect(writeText).toHaveBeenCalledExactlyOnceWith(input.value)
    expect(execCommand).not.toHaveBeenCalled()
  })

  it.each([
    ['HTTPS でないため Clipboard API を使えない', undefined],
    ['Clipboard API が拒否された', { writeText: vi.fn().mockRejectedValue(new Error('denied')) }],
  ])('%s場合、入力欄を選択して execCommand でコピーする', async (_, clipboard) => {
    stubClipboard(clipboard)
    execCommand.mockImplementation(() => {
      expect(input).toHaveFocus()
      expect(input.selectionEnd).toBe(input.value.length)
      return true
    })

    expect(await copyFromInput(input)).toBe(true)
    expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy')
  })

  it('どちらの方法でもコピーできない場合、false を返す', async () => {
    stubClipboard(undefined)
    execCommand.mockReturnValue(false)

    expect(await copyFromInput(input)).toBe(false)
  })
})
