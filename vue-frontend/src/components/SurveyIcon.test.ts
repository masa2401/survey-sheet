import { render } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'

import SurveyIcon from './SurveyIcon.vue'

const iconOf = (container: Element) =>
  container.querySelector<HTMLElement>('[data-slot="survey-icon"]')

describe('SurveyIcon', () => {
  it('URL のアイコンを、読み上げの対象外にして表示する', () => {
    const { container } = render(SurveyIcon, {
      props: { url: '/api/icons/solid/pen-to-square.svg' },
    })

    const icon = iconOf(container)
    expect(icon?.style.getPropertyValue('--icon')).toBe('url(/api/icons/solid/pen-to-square.svg)')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })

  it('大きさは、親コンポーネントが指定する class で決まる', () => {
    const { container } = render(SurveyIcon, {
      props: { url: '/api/icons/solid/pen-to-square.svg' },
      attrs: { class: 'size-14' },
    })

    expect(iconOf(container)).toHaveClass('size-14')
  })

  it('URL が無い場合、何も表示しない', () => {
    const { container } = render(SurveyIcon, { props: { url: null } })

    expect(iconOf(container)).toBeNull()
    expect(container.querySelectorAll('span')).toHaveLength(0)
  })
})
