import { ar } from '../src/lib/i18n/ar'
import { de } from '../src/lib/i18n/de'
import { t, setLang, dirOf } from '../src/lib/i18n'

test('ar and de have identical keys', () => expect(Object.keys(ar).sort()).toEqual(Object.keys(de).sort()))
test('dirOf', () => {
  expect(dirOf('ar')).toBe('rtl')
  expect(dirOf('de')).toBe('ltr')
})
test('t interpolates', () => {
  setLang('de')
  expect(t('streakDays', { n: 12 })).toBe('12 Tage')
})
test('t follows language switch', () => {
  setLang('ar')
  expect(t('tabToday')).toBe(ar.tabToday)
})
