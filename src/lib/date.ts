// Datum immer als lokaler Kalendertag 'YYYY-MM-DD' (nie UTC).

const pad = (n: number) => String(n).padStart(2, '0')

function fmt(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number)
  return [y, m, d]
}

export function today(now: Date = new Date()): string {
  return fmt(now)
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date)
  return fmt(new Date(y, m - 1, d + n))
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a)
  const [y2, m2, d2] = parts(b)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}
