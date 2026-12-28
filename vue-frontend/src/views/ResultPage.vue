<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'

import AnimatedIconButton from '@/components/AnimatedIconButton.vue'
import EditableNameHeading from '@/components/EditableNameHeading.vue'
import ErrorPanel from '@/components/ErrorPanel.vue'
import LoadErrorPanel from '@/components/LoadErrorPanel.vue'
import ResultSkeleton from '@/components/ResultSkeleton.vue'
import ReturnMenu from '@/components/ReturnMenu.vue'
import ScaleGuide from '@/components/ScaleGuide.vue'
import ShareMenu from '@/components/ShareMenu.vue'
import SurveyIcon from '@/components/SurveyIcon.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigation } from '@/composables/useNavigation'
import { useTexts } from '@/composables/useTexts'
import { useAnswerStore } from '@/stores/useAnswerStore'
import type { SheetGroup } from '@/types'
import { fetchSheet, previewSheet } from '@/utils/api'
import { getDefinition } from '@/utils/definition'
import { waitForImages } from '@/utils/images'
import { getIdFromQuery } from '@/utils/shareUtils'
import { toRequestGroups } from '@/utils/sheetRequest'
import { toStars } from '@/utils/stars'
import { restartWithNewVersion } from '@/utils/versionCheck'

const store = useAnswerStore()
const t = useTexts()
const { visitTop, visitSurvey } = useNavigation()

// 定義の読み込みに失敗した場合は App.vue がエラー画面を表示するため、このページでは定義が必ず存在する
const definition = getDefinition()!
const levelCount = definition.display.scale.levels.length
// スキーマの規則で、見出しは必ず {name} で始まる
const headingSuffix = definition.display.result.heading.slice('{name}'.length)

type PageState =
  | { type: 'loading' }
  | { type: 'ready' }
  | { type: 'ownError' }
  | { type: 'sharedError'; title: string; message: string }

const pageState = ref<PageState>({ type: 'loading' })
const groups = ref<SheetGroup[]>([])
/** 共有リンクで開いたシートの名前。閲覧者自身の名前（ストア）とは分けて持つ */
const sharedName = ref<string>('')
const sharedId = getIdFromQuery(useRoute().query)
const isSharedView = sharedId !== null

const iconUrl = (groupId: string): string | null => definition.icons.groups[groupId] ?? null

// Gotenberg はフォントの読み込みしか待たないため、アイコンの画像の読み込みが終わってから準備完了とする
const isPdfReady = ref<boolean>(false)

const showGroups = async (sheetGroups: SheetGroup[]): Promise<void> => {
  groups.value = sheetGroups
  pageState.value = { type: 'ready' }
  await waitForImages(sheetGroups.flatMap((group) => iconUrl(group.id) ?? []))
  isPdfReady.value = true
}

const loadShared = async (id: string): Promise<void> => {
  const result = await fetchSheet(id)
  if (result.status === 'success') {
    sharedName.value = result.userName
    await showGroups(result.groups)
    return
  }
  if (result.status === 'expired') {
    const { title, message } = t.result.expired
    pageState.value = { type: 'sharedError', title, message: message(result.expiryDays) }
    return
  }
  const { title, message } = result.status === 'notFound' ? t.result.notFound : t.loadError
  pageState.value = { type: 'sharedError', title, message }
}

const loadOwn = async (): Promise<void> => {
  const result = await previewSheet({
    version: store.version,
    groups: toRequestGroups(definition.survey.groups, store.checkedItems),
  })
  if (result.status === 'success') {
    await showGroups(result.data.groups)
    return
  }
  if (result.status === 'versionMismatch') {
    restartWithNewVersion()
    return
  }
  pageState.value = { type: 'ownError' }
}

onMounted(() => (sharedId === null ? loadOwn() : loadShared(sharedId)))

const displayName = computed<string>(
  () => (isSharedView ? sharedName.value : store.userName) || t.result.guestName,
)

const nameHeading = useTemplateRef<InstanceType<typeof EditableNameHeading>>('nameHeading')
</script>

<!--
  `data-pdf-ready` / `data-pdf-error` は、Gotenberg が描画完了を判定するための契約属性。
  判定式（GotenbergPdfRenderer.java の WAIT_FOR_EXPRESSION）はこの2つだけを参照するため、
  レイアウト都合でクラス名や構造を変えても壊れない。属性名の変更・削除を行う場合は
  判定式も同時に変更すること。
  ErrorPanel は単一ルートの子コンポーネントのため、`data-pdf-error` はルート要素へフォールスルーする。
-->
<template>
  <div
    v-if="pageState.type === 'loading' || pageState.type === 'ready'"
    :data-pdf-ready="isPdfReady || undefined"
    class="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:py-14 print:max-w-none print:p-0"
  >
    <Card
      class="print:break-inside-avoid print:rounded-none print:bg-transparent print:shadow-none"
    >
      <CardContent class="space-y-4">
        <div class="flex items-center justify-center gap-2">
          <Skeleton
            v-if="pageState.type === 'loading'"
            class="h-9 w-72 max-w-full sm:h-10"
          />
          <h2
            v-else-if="isSharedView"
            class="text-center text-3xl font-extrabold sm:text-4xl print:break-after-avoid print:text-2xl"
          >
            {{ displayName }}{{ headingSuffix }}
          </h2>
          <EditableNameHeading
            v-else
            ref="nameHeading"
            :initial-name="store.userName"
            :display-name="displayName"
            :suffix="headingSuffix"
            @commit="store.setUserName"
          />
        </div>
        <ScaleGuide />
      </CardContent>
    </Card>

    <div class="mt-8 space-y-6 print:mt-4 print:space-y-4">
      <ResultSkeleton v-if="pageState.type === 'loading'" />

      <!-- WebKit は column フレックスのページ分割に対応しておらず、中の break-inside: avoid が効かない。
       印刷時はブロックにして分割できるようにし、効かなくなる gap の代わりに mt-4 で間隔を取る -->
      <Card
        v-for="group in groups"
        :key="group.id"
        class="gap-4 print:block print:rounded-none print:bg-transparent print:py-4 print:shadow-none print:[&>*+*]:mt-4"
      >
        <CardHeader>
          <div class="flex items-center justify-center gap-2">
            <SurveyIcon
              :url="iconUrl(group.id)"
              class="size-8 print:size-7"
            />
            <CardTitle class="text-xl font-bold sm:text-2xl print:break-after-avoid print:text-lg">
              {{ group.label }}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent class="space-y-6 print:space-y-4">
          <div
            v-for="question in group.questions"
            :key="question.id"
          >
            <h4
              class="mb-3 leading-relaxed font-bold print:mb-2 print:break-inside-avoid print:break-after-avoid print:text-base"
            >
              {{ question.title }}
            </h4>
            <ul class="space-y-3 print:space-y-2">
              <li
                v-for="item in question.items"
                :key="item.id"
                data-slot="item-card"
                class="border-l-2 border-border py-1 pl-3 print:break-inside-avoid"
              >
                <div
                  data-slot="item-info"
                  class="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-1"
                >
                  <span class="font-medium">{{ item.label }}</span>
                  <span class="flex shrink-0 items-center max-sm:justify-between">
                    <span
                      class="text-lg text-rating print:text-base print:text-current print:[print-color-adjust:exact]"
                    >
                      {{ toStars(item.value, levelCount) }}
                    </span>
                    <span class="text-xs text-muted-foreground"
                      >&nbsp;{{ t.result.value(item.value, levelCount) }}</span
                    >
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
    <div
      data-slot="result-actions"
      class="mt-10 flex flex-wrap justify-center gap-4 max-sm:mx-auto max-sm:w-fit max-sm:flex-col print:hidden"
    >
      <template v-if="!isSharedView">
        <AnimatedIconButton
          icon="fa-solid fa-arrow-left"
          :label="t.result.edit"
          animation-type="beat"
          variant="secondary"
          @click="visitSurvey"
        />

        <ShareMenu
          @save="nameHeading?.commitDraft()"
          @saved="nameHeading?.lock()"
        />

        <ReturnMenu />
      </template>

      <template v-else>
        <AnimatedIconButton
          icon="fa-solid fa-pen"
          :label="t.result.startOwn"
          animation-type="beat"
          @click="visitTop"
        />
      </template>
    </div>
  </div>

  <LoadErrorPanel v-else-if="pageState.type === 'ownError'" />

  <ErrorPanel
    v-else
    data-pdf-error
    :title="pageState.title"
  >
    <template #icon>
      <font-awesome-icon
        icon="fa-solid fa-triangle-exclamation"
        class="text-5xl"
      />
    </template>
    <template #message>{{ pageState.message }}</template>
    <template #actions>
      <AnimatedIconButton
        icon="fa-regular fa-house"
        :label="t.common.backToTop"
        animation-type="beat"
        @click="visitTop"
      />
    </template>
  </ErrorPanel>
</template>
