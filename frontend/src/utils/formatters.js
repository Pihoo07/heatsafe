
export function formatLabel(value) {
  if (typeof value !== 'string' || !value) {
    return 'Not available'
  }

  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}
