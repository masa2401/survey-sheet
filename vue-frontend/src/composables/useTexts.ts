import { type Texts, createTexts } from '@/data/texts'
import { getDefinition } from '@/utils/definition'

export const useTexts = (): Texts => createTexts(getDefinition()?.display.scale.name ?? '')
