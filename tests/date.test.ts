import { today, addDays, daysBetween } from '../src/lib/date'

test('today uses local calendar day', () => {
  expect(today(new Date(2026, 10, 30, 0, 30))).toBe('2026-11-30') // 00:30 lokal
})
test('addDays crosses month', () => expect(addDays('2026-11-30', 1)).toBe('2026-12-01'))
test('addDays crosses DST change', () => expect(addDays('2026-10-24', 2)).toBe('2026-10-26'))
test('daysBetween', () => expect(daysBetween('2026-11-28', '2026-12-01')).toBe(3))
