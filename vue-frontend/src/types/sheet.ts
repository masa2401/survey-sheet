export type SheetItem = {
  id: number
  label: string
  value: number
}

export type SheetQuestion = {
  id: number
  title: string
  items: SheetItem[]
}

/** 文言つきの回答のグループ。組み立てと読み出しの応答で同じ形 */
export type SheetGroup = {
  id: string
  label: string
  questions: SheetQuestion[]
}

export type SheetRequestGroup = {
  id: string
  questions: { id: number; items: { id: number; value: number }[] }[]
}

export type PreviewSheetRequest = {
  version: string
  groups: SheetRequestGroup[]
}

export type SaveSheetRequest = PreviewSheetRequest & {
  idempotencyKey: string
  userName: string
}
