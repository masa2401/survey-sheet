<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import BaseButton from '@/components/BaseButton.vue'
import { useNameCommit } from '@/composables/useNameCommit'
import { useTexts } from '@/composables/useTexts'
import { getDefinition } from '@/utils/definition'

interface Props {
  /** 初期値。useNameCommit生成時に一度だけ読み取られ、以降のpropsの変更には反応しない */
  initialName: string
  /** 現在表示すべき名前。store.userNameの変更にリアクティブに追従する */
  displayName: string
  /** 名前の後ろに続く見出しの文言 */
  suffix: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  commit: [name: string]
}>()

const t = useTexts()
const maxLength = getDefinition()!.limits.userNameMaxLength

const {
  phase: namePhase,
  draft: nameDraft,
  isNameInputting,
  showEditButton,
  editableWindowMs,
  requestCommit: requestNameCommit,
  cancelPendingCommit: cancelNameCommit,
  startEdit: startNameEdit,
  commitDraft,
  lock,
} = useNameCommit(props.initialName, {
  onCommit: (name) => emit('commit', name),
})

// シートの保存は共有メニューで行うため、名前の確定と固定は親コンポーネントから呼び出す
defineExpose({ commitDraft, lock })

/**
 * 確定済みで入力欄を表示しない状態。確定待ち（confirming）は再フォーカスで確定を
 * キャンセルできる仕様のため、入力欄のまま残す
 */
const isNameCommitted = computed<boolean>(
  () => namePhase.value === 'editable' || namePhase.value === 'locked',
)

const nameInputRef = useTemplateRef<HTMLInputElement>('nameInput')

/** 押したボタン自体が消えるため、フォーカスを出現した入力欄へ移す */
const handleStartEdit = async (): Promise<void> => {
  startNameEdit()
  await nextTick()
  nameInputRef.value?.focus()
}

const handleNameFocus = (): void => cancelNameCommit()

const handleNameBlur = (): void => requestNameCommit()

/** 日本語入力の変換を確定する Enter かどうか。Safari は変換の終了後に keydown を発火するため、keyCode も確認する */
const isComposingKey = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229

const handleNameKeydown = (event: KeyboardEvent): void => {
  // 変換中にフォーカスを外すと、Mac の Chrome では確定した文字が二重に入力される
  if (event.key !== 'Enter' || isComposingKey(event)) return
  event.preventDefault()
  ;(event.target as HTMLInputElement).blur()
}

const isEditProgressCollapsed = ref<boolean>(false)

watch(showEditButton, (visible) => {
  if (!visible) return
  isEditProgressCollapsed.value = false
  // w-full を一度描画させてから w-0 へ切り替えないと transition が走らない。
  // 1回目の rAF は描画の前に実行されるため、2回待つ
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      isEditProgressCollapsed.value = true
    })
  })
})
</script>
<template>
  <h2
    data-slot="user-name-heading"
    class="sr-only"
    aria-live="polite"
  >
    {{ displayName }}{{ suffix }}
  </h2>
  <div
    class="flex min-w-0 flex-wrap items-baseline justify-center gap-1 text-3xl font-extrabold sm:text-4xl print:text-2xl"
  >
    <div class="grid max-w-full min-w-0 items-baseline">
      <!-- 入力値の複製。visibility:hidden なので見えないまま場所を占有し、この幅がグリッドの
       列幅＝入力欄（確定後は表示用テキスト）の幅になる。フォントは preflight の font:inherit で input と一致する。
       input の size="1" は、既定の幅（20文字分）が列幅を押し広げないようにするため -->
      <span
        class="invisible col-start-1 row-start-1 overflow-hidden px-2 whitespace-pre"
        aria-hidden="true"
        >{{ nameDraft || t.nameHeading.placeholder }}</span
      >
      <!-- 確定後は入力欄ではなく表示用テキストにする。読み上げは sr-only の h2 が担うため aria-hidden。
           px-2 と透明な border-b-2 は入力欄と位置・高さを揃えるため -->
      <span
        v-if="isNameCommitted"
        data-slot="name-display"
        class="col-start-1 row-start-1 min-w-0 overflow-hidden border-b-2 border-transparent px-2 text-center text-ellipsis whitespace-pre"
        aria-hidden="true"
        >{{ nameDraft }}</span
      >
      <input
        v-else
        ref="nameInput"
        v-model="nameDraft"
        type="text"
        data-slot="name-input"
        size="1"
        class="col-start-1 row-start-1 w-full min-w-0 rounded-lg border-b-2 border-dashed border-transparent bg-field px-2 text-center transition-colors placeholder:text-muted-foreground read-only:cursor-default read-only:bg-transparent hover:border-ring read-only:hover:border-transparent focus:border-ring read-only:focus:border-transparent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none print:break-after-avoid print:border-none print:ring-0"
        :readonly="!isNameInputting"
        :maxlength="maxLength"
        :aria-label="t.nameHeading.label(maxLength)"
        :placeholder="t.nameHeading.placeholder"
        @focus="handleNameFocus"
        @blur="handleNameBlur"
        @keydown="handleNameKeydown"
      />
      <!-- 名前の真下に置くため同じ列の2行目に配置する。幅0の箱の中で中央揃えにして左右へ
           はみ出させ、ボタン幅が列幅（＝名前欄の幅）を押し広げないようにする -->
      <div
        v-if="showEditButton"
        class="col-start-1 row-start-2 flex w-0 justify-center justify-self-center pt-2 print:hidden"
      >
        <div class="flex flex-col gap-1">
          <BaseButton
            data-slot="edit-name-button"
            variant="outline"
            size="sm"
            @click="handleStartEdit"
          >
            <font-awesome-icon icon="fa-solid fa-pen-to-square" />
            {{ t.nameHeading.edit }}
          </BaseButton>
          <div
            class="h-1 w-full overflow-hidden rounded-full bg-primary/20"
            aria-hidden="true"
          >
            <div
              data-slot="edit-progress-fill"
              class="h-full bg-primary transition-[width] ease-linear"
              :class="isEditProgressCollapsed ? 'w-0' : 'w-full'"
              :style="{ transitionDuration: `${editableWindowMs}ms` }"
            ></div>
          </div>
        </div>
      </div>
    </div>
    <span aria-hidden="true">{{ suffix }}</span>
  </div>
</template>
