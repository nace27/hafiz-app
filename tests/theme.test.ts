import { resolveTheme, applyTheme } from '../src/lib/theme'

test('auto follows system', () => {
  expect(resolveTheme('auto', true)).toBe('dark')
  expect(resolveTheme('auto', false)).toBe('light')
  expect(resolveTheme('light', true)).toBe('light')
  expect(resolveTheme('dark', false)).toBe('dark')
})
test('applyTheme sets data-theme on html', () => {
  applyTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  applyTheme('light')
  expect(document.documentElement.dataset.theme).toBe('light')
})
