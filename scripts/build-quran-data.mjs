// Holt den Korantext einmalig von der Quran.com-API und legt ihn als statische Dateien ab.
// Aufruf: node scripts/build-quran-data.mjs   → public/data/meta.json + public/data/pages/NNN.json
// Quelle: https://api.quran.com (Text unverändert, Uthmani + imlaei, Madani-Mushaf 604 Seiten)
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'

const API = 'https://api.quran.com/api/v4'
const OUT = new URL('../public/data/', import.meta.url)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(new URL('pages/', OUT), { recursive: true })

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(API + path, { headers: { 'User-Agent': 'hafiz-app-build' } })
    if (r.ok) return r.json()
    if (attempt >= 5) throw new Error(`${r.status} ${path}`)
    await sleep(1000 * attempt)
  }
}

const pad = (n) => String(n).padStart(3, '0')

const chapters = (await get('/chapters?language=de')).chapters
const suras = chapters.map((c) => ({ n: c.id, nameAr: c.name_arabic, nameSimple: c.name_simple, ayat: c.verses_count, pages: c.pages }))
const ayahPage = suras.map((s) => Array(s.ayat).fill(0))
const juzStartPage = Array(31).fill(0)
const juzStart = Array(31).fill('')
const seen = new Set()

for (let page = 1; page <= 604; page++) {
  const file = new URL(`pages/${pad(page)}.json`, OUT)
  let data
  if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf8'))
  else {
    const verses = []
    for (let p = 1; ; p++) {
      const r = await get(`/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei,line_number&per_page=50&page=${p}`)
      verses.push(...r.verses)
      if (!r.pagination.next_page) break
    }
    const ayat = verses
      .map((v) => {
        const [sura, aya] = v.verse_key.split(':').map(Number)
        const words = v.words
          .filter((w) => w.char_type_name === 'word')
          .map((w) => ({ pos: w.position, uth: w.text_uthmani, iml: w.text_imlaei, line: w.line_number }))
        return { key: v.verse_key, sura, aya, page, juz: v.juz_number, words }
      })
      // Aya gehört zur Seite, unter der die API sie zuerst liefert (= Seite ihres Anfangs); Doppelte raus
      .filter((a) => !seen.has(a.key))
    data = { page, juz: ayat[0].juz, ayat }
    writeFileSync(file, JSON.stringify(data))
    await sleep(200)
  }
  for (const a of data.ayat) {
    seen.add(a.key)
    ayahPage[a.sura - 1][a.aya - 1] = page
    if (!juzStart[a.juz]) { juzStart[a.juz] = a.key; juzStartPage[a.juz] = page }
  }
  if (page % 50 === 0) console.log('Seite', page)
}

writeFileSync(new URL('meta.json', OUT), JSON.stringify({ suras, juzStartPage, juzStart, ayahPage }))
const total = ayahPage.flat().length
const missing = ayahPage.flat().filter((p) => !p).length
console.log(`fertig: ${total} Ayat, ohne Seite: ${missing}`)
if (missing) process.exit(1)
