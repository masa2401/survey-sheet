import { render, screen } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

import ScaleGuide from './ScaleGuide.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

describe('ScaleGuide', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  it('尺度の段階ごとに、星と段階の説明を表示する', () => {
    render(ScaleGuide)

    expect(screen.getAllByRole('listitem').map((item) => item.textContent?.trim())).toEqual([
      '★☆☆☆☆： 低い',
      '★★☆☆☆： やや低い',
      '★★★☆☆： ふつう',
      '★★★★☆： やや高い',
      '★★★★★： 高い',
    ])
  })
})
