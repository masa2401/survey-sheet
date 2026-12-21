import { afterEach, describe, expect, it, vi } from 'vitest'

import { waitForImages } from './images'

describe('waitForImages', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('すべての画像が、読めても読めなくても終わるまで待つ', async () => {
    const images: { src: string; onload: () => void; onerror: () => void }[] = []
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        onload = () => {}
        onerror = () => {}
        constructor() {
          images.push(this)
        }
      },
    )
    const done = vi.fn()

    const waiting = waitForImages(['/a.svg', '/b.svg']).then(done)
    expect(images.map((image) => image.src)).toEqual(['/a.svg', '/b.svg'])

    images[0]!.onload()
    await Promise.resolve()
    expect(done).not.toHaveBeenCalled()

    images[1]!.onerror()
    await waiting
    expect(done).toHaveBeenCalledOnce()
  })

  it('画像が無ければ、すぐに終わる', async () => {
    await expect(waitForImages([])).resolves.toBeUndefined()
  })
})
