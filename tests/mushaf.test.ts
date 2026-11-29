import { readFileSync } from 'node:fs'
import { render } from '@testing-library/svelte'
import type { Meta } from '../src/lib/quran/types'
import MushafGrid from '../src/components/MushafGrid.svelte'
import { weakSpots } from '../src/lib/plan/weak'

const meta: Meta = JSON.parse(readFileSync('tests/fixtures/meta.json', 'utf8'))

test('grid has 30 juz columns and 604 pages', () => {
  const { container } = render(MushafGrid, { meta, status: () => 'none' })
  expect(container.querySelectorAll('[data-juz]')).toHaveLength(30)
  expect(container.querySelectorAll('[data-page]')).toHaveLength(604)
})
test('page 604 maps to juz 30 column, juz 30 has 23 pages', () => {
  const { container } = render(MushafGrid, { meta, status: (p: number) => (p === 604 ? 'solid' : 'none') })
  const col = container.querySelector('[data-juz="30"]')!
  expect(col.querySelector('[data-page="604"]')).toHaveClass('solid')
  expect(col.querySelectorAll('[data-page]')).toHaveLength(23)
})
test('weak spots ranked by mistakes in last 14 days, neighbours merged', () => {
  const m = (ayah: string, date = '2026-11-28') => ({ ayah: ayah as `${number}:${number}`, wordPos: 1, date, status: 'wrong' as const })
  const spots = weakSpots([m('68:10'), m('68:11'), m('68:11'), m('68:13'), m('78:31'), m('78:32'), m('82:6'), m('2:1', '2026-10-01')], '2026-11-29')
  expect(spots.map((s) => [s.from, s.to, s.count])).toEqual([
    ['68:10', '68:13', 4],
    ['78:31', '78:32', 2],
    ['82:6', '82:6', 1],
  ])
})
