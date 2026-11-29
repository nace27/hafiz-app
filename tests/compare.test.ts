import { checkRecitation, normalize } from '../src/lib/compare/compare'

const e1124 = ['وَلَمْ', 'يَكُن', 'لَّهُ', 'كُفُوًا', 'أَحَدٌ']

test('correct recitation', () => {
  const r = checkRecitation(['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ'], 'قُلْ هُوَ اللَّهُ أَحَدٌ')
  expect(r.hasErrors).toBe(false)
  expect(r.perWord).toEqual(['ok', 'ok', 'ok', 'ok'])
})
test('omitted word', () => {
  expect(checkRecitation(e1124, 'وَلَمْ لَهُ كُفُوًا أَحَدٌ').perWord).toEqual(['ok', 'missing', 'ok', 'ok', 'ok'])
})
test('swapped words are wrong, rest ok', () => {
  const r = checkRecitation(['وَمِن', 'شَرِّ', 'غَاسِقٍ', 'إِذَا', 'وَقَبَ'], 'شَرِّ وَمِنْ غَاسِقٍ إِذَا وَقَبَ')
  expect(r.perWord.slice(2)).toEqual(['ok', 'ok', 'ok'])
  expect(r.hasErrors).toBe(true)
  expect(r.perWord.slice(0, 2)).not.toContain('ok')
})
test('substituted word is wrong', () => {
  const r = checkRecitation(['مِن', 'شَرِّ', 'الْوَسْوَاسِ', 'الْخَنَّاسِ'], 'مِنْ شَرِّ اهْدِنَا الْخَنَّاسِ')
  expect(r.perWord).toEqual(['ok', 'ok', 'wrong', 'ok'])
})
test('extra word is recorded after the previous expected word', () => {
  const r = checkRecitation(['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ'], 'قُلْ هُوَ اللَّهُ الصَّمَدُ أَحَدٌ')
  expect(r.perWord).toEqual(['ok', 'ok', 'ok', 'ok'])
  expect(r.extraAfter).toEqual([2])
  expect(r.hasErrors).toBe(true)
})
test('spelling variants tolerated', () => {
  expect(checkRecitation(['ٱلْعَـٰلَمِينَ'], 'الْعَالَمِينَ').perWord).toEqual(['ok'])
})
test('empty recognition is not an error', () => {
  const r = checkRecitation(e1124, '  ')
  expect(r.empty).toBe(true)
  expect(r.hasErrors).toBe(false)
  expect(r.perWord).toEqual(['ok', 'ok', 'ok', 'ok', 'ok'])
})
test('normalize strips tashkeel and unifies alef forms', () => {
  expect(normalize('ٱللَّهُ')).toBe(normalize('الله'))
  expect(normalize('إِذَا')).toBe('اذا')
})
