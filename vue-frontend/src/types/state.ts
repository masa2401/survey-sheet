export type StarLevel = 1 | 2 | 3 | 4 | 5

export type AnswerSelection = {
  answerId: number
  isChecked: boolean
  value?: StarLevel
}

export type QuestionSelection = {
  questionId: number
  answers: AnswerSelection[]
}

export type CategorySelection = {
  categoryId: number
  isChecked: boolean
  questions: QuestionSelection[]
}

export interface SurveyState {
  userName: string
  selections: CategorySelection[]
}

/** 入力チェックのエラー1件 */
export interface ValidationError {
  groupLabel: string
  questionTitle: string
}
