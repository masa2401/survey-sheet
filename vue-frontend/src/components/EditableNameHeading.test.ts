import userEvent from '@testing-library/user-event'
import { fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { testDefinition } from '@/testing/definition'
import { getDefinition } from '@/utils/definition'

import EditableNameHeading from './EditableNameHeading.vue'

vi.mock('@/utils/definition', () => ({ getDefinition: vi.fn() }))

const renderHeading = (props = {}) =>
  render(EditableNameHeading, {
    props: { initialName: '', displayName: 'Guest', suffix: 'のアンケート', ...props },
    global: { stubs: { 'font-awesome-icon': true } },
  })

const nameInput = () => screen.getByRole('textbox', { name: '名前（20文字まで）' })

const queryNameInput = () => screen.queryByRole('textbox', { name: '名前（20文字まで）' })

const nameDisplay = (container: Element) => container.querySelector('[data-slot="name-display"]')

const editButton = () => screen.getByRole('button', { name: '名前を編集する' })

describe('EditableNameHeading', () => {
  beforeEach(() => {
    vi.mocked(getDefinition).mockReturnValue(testDefinition)
  })

  // ─── 表示 ────────────────────────────────────────────────────

  it('displayName が見出しに表示される', () => {
    renderHeading()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Guestのアンケート')
  })

  it('名前の文字数の上限は、定義の API の値を使う', () => {
    vi.mocked(getDefinition).mockReturnValue({
      ...testDefinition,
      limits: { userNameMaxLength: 5 },
    })
    renderHeading()

    expect(screen.getByRole('textbox', { name: '名前（5文字まで）' })).toHaveAttribute(
      'maxlength',
      '5',
    )
  })

  it('initialName が空の場合、最初から編集可能（readonly ではない）', () => {
    renderHeading()
    expect(nameInput()).not.toHaveAttribute('readonly')
  })

  it('initialName が設定済みの場合、入力欄ではなくテキストとして名前を表示する', () => {
    const { container } = renderHeading({ initialName: '山田太郎', displayName: '山田太郎' })
    expect(queryNameInput()).not.toBeInTheDocument()
    expect(nameDisplay(container)).toHaveTextContent('山田太郎')
  })

  it('displayName の変更は見出しに反映されるが、入力中の draft には影響しない', async () => {
    const user = userEvent.setup()
    const { rerender } = renderHeading()
    await user.type(nameInput(), '入力中')

    await rerender({ displayName: '更新後の名前' })

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('更新後の名前のアンケート')
    expect(nameInput()).toHaveValue('入力中')
  })

  // ─── Enterキー ────────────────────────────────────────────────

  it('Enterキーを押すと入力欄が blur される', async () => {
    renderHeading()
    const input = nameInput()
    const blurSpy = vi.spyOn(input, 'blur')

    await fireEvent.keyDown(input, { key: 'Enter' })

    expect(blurSpy).toHaveBeenCalledOnce()
  })

  it.each([
    ['変換の途中に届く Enter', { isComposing: true }],
    ['変換が終わってから届く Enter（Safari）', { isComposing: false, keyCode: 229 }],
  ])('%s では blur されない', async (_, init) => {
    renderHeading()
    const input = screen.getByRole('textbox')
    input.focus()

    await fireEvent.keyDown(input, { key: 'Enter', ...init })

    expect(input).toHaveFocus()
  })

  it('Enter以外のキーでは blur されない', async () => {
    renderHeading()
    const input = nameInput()
    const blurSpy = vi.spyOn(input, 'blur')

    await fireEvent.keyDown(input, { key: 'a' })

    expect(blurSpy).not.toHaveBeenCalled()
  })

  // ─── コミットフロー（デバウンス） ──────────────────────────────────

  describe('コミットフロー', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    /** フェイクタイマー下で user-event を使うには、時間を進める関数を渡す必要がある */
    const setupUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    const typeNameAndBlur = async (user: ReturnType<typeof setupUser>) => {
      await user.type(nameInput(), '山田太郎')
      await user.tab()
    }

    it('入力してblurすると、一定時間後に commit イベントが発火する', async () => {
      const user = setupUser()
      const { emitted } = renderHeading()

      await typeNameAndBlur(user)
      await vi.advanceTimersByTimeAsync(2000)

      expect(emitted().commit).toEqual([['山田太郎']])
    })

    it('確定前にもう一度focusすると、commit はキャンセルされ発火しない', async () => {
      const user = setupUser()
      const { emitted } = renderHeading()

      await typeNameAndBlur(user)
      await user.click(nameInput())
      await vi.advanceTimersByTimeAsync(2000)

      expect(emitted().commit).toBeUndefined()
    })

    it('確定待ちの間は、readonly の入力欄のまま残る', async () => {
      const user = setupUser()
      renderHeading()

      await typeNameAndBlur(user)

      expect(nameInput()).toHaveAttribute('readonly')
    })

    it('コミット確定後は名前がテキスト表示になり、「名前を編集する」ボタンが表示される', async () => {
      const user = setupUser()
      const { container } = renderHeading()

      await typeNameAndBlur(user)
      await vi.advanceTimersByTimeAsync(2000)

      expect(queryNameInput()).not.toBeInTheDocument()
      expect(nameDisplay(container)).toHaveTextContent('山田太郎')
      expect(editButton()).toBeInTheDocument()
    })

    it('コミット確定後、編集可能期間のプログレスバーがレンダリングされる', async () => {
      const user = setupUser()
      const { container } = renderHeading()

      await typeNameAndBlur(user)
      await vi.advanceTimersByTimeAsync(2000)

      expect(container.querySelector('[data-slot="edit-progress-fill"]')).toBeInTheDocument()
    })

    it('「名前を編集する」をクリックすると、編集可能な入力欄に戻りフォーカスが移る', async () => {
      const user = setupUser()
      renderHeading()

      await typeNameAndBlur(user)
      await vi.advanceTimersByTimeAsync(2000)

      await user.click(editButton())

      expect(nameInput()).not.toHaveAttribute('readonly')
      expect(nameInput()).toHaveValue('山田太郎')
      expect(nameInput()).toHaveFocus()
    })
  })
})
