export type Item = {
  id: number
  label: string
}

export type Question = {
  id: number
  title: string
  prompt: string
  items: Item[]
}

export type Group = {
  id: string
  label: string
  selectable: boolean
  description: string | null
  questions: Question[]
}

export type Display = {
  appName: string
  appIcon: string | null
  fileName: string
  scale: { name: string; levels: string[] }
  groupIcons: Record<string, string>
  top: { banner: string[] | null; heading: string | null }
  result: { heading: string }
  csv: { itemHeading: string }
}

export type Limits = {
  userNameMaxLength: number
}

export type Definition = {
  version: string
  survey: { groups: Group[] }
  display: Display
  icons: { app: string | null; groups: Record<string, string> }
  limits: Limits
}
