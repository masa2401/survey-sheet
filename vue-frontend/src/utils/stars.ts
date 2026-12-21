export const toStars = (value: number, levelCount: number): string =>
  '★'.repeat(value) + '☆'.repeat(levelCount - value)
