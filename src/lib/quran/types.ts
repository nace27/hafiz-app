export type AyahKey = `${number}:${number}`

export interface Word { pos: number; uth: string; iml: string; line: number }

export interface Ayah { key: AyahKey; sura: number; aya: number; page: number; juz: number; words: Word[] }

/** Aya gehört zur Seite, auf der ihr erstes Wort steht. */
export interface PageData { page: number; juz: number; ayat: Ayah[] }

export interface SuraInfo { n: number; nameAr: string; nameSimple: string; ayat: number; pages: [number, number] }

export interface Meta {
  suras: SuraInfo[]
  /** Index 1..30 */
  juzStartPage: number[]
  /** Index 1..30, erste Aya des Juz */
  juzStart: AyahKey[]
  /** ayahPage[sura-1][aya-1] = Seite */
  ayahPage: number[][]
}
