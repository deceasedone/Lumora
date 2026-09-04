// Todo dates are calendar days in the user's own timezone, stored as a bare
// DATE column. Formatting from UTC shifted tasks a day for most of the world.

export function toDateKey(d: Date | undefined | null): string {
  if (!d || isNaN(d.getTime())) return ""
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function todayKey(): string {
  return toDateKey(new Date())
}

export function fromDateKey(key: string): Date | null {
  const parts = key?.split("-").map(Number)
  if (!parts || parts.length !== 3 || parts.some(isNaN)) return null
  const d = new Date(parts[0], parts[1] - 1, parts[2])
  return isNaN(d.getTime()) ? null : d
}

// The API can echo either "2026-09-04" or a full ISO timestamp.
export function normalizeDateKey(value: string | null | undefined): string {
  if (!value) return ""
  return value.length > 10 ? toDateKey(new Date(value)) : value
}
