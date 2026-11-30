import { checkRecitation, type CheckResult } from '../compare/compare'
import type { Ayah, AyahKey, Meta } from '../quran/types'
import { repo } from '../store/repo'
import type { MistakeRecord, PageState, Portion, StationKind } from '../store/types'
import { advanceCursor, promoteLearned, reviewed } from '../plan/pages'
import type { Step } from './steps'

export interface RunnerDeps {
  kind: StationKind
  steps: Step[]
  minutes: number
  getAyat: (keys: AyahKey[]) => Promise<Ayah[]>
  today: () => string
  meta: Meta
  /** Neu lernen: die aktive Portion */
  portion?: Portion | null
  /** Wiederholen/Festigen: aktueller Stand der Seiten */
  pages?: PageState[]
  /** false = Zusatzübung (z. B. schwache Stelle), zählt nicht als Station des Tages */
  countsAsStation?: boolean
}

/**
 * Führt eine Station Schritt für Schritt durch. Der Zwischenstand wird bewusst nicht gespeichert:
 * wird die App geschlossen, beginnt die Station beim nächsten Mal von vorn.
 */
export class StationRunner {
  index = $state(0)
  lastResult = $state<CheckResult | null>(null)
  finished = $state(false)
  private lastMistakeIds: number[] = []
  /** Seite → hatte Fehler (Wiederholen/Festigen) */
  private pageErrors = new Map<number, boolean>()
  /** Ergebnis des letzten Versuchs je Schritt (Neu lernen: Abschluss zählt) */
  private stepErrors = new Map<number, boolean>()
  /** ohne Prüfung übersprungene Seiten: Plan dieser Seiten bleibt unverändert */
  private skippedPages = new Set<number>()

  constructor(private deps: RunnerDeps) {}

  get current(): Step {
    return this.deps.steps[this.index]
  }
  get total(): number {
    return this.deps.steps.length
  }

  async listened(): Promise<'next' | 'done'> {
    return this.advance()
  }

  /** Vortrag prüfen. 'retry' = leer oder mit Fehlern (Nutzerin wählt Nochmal oder Weiter). */
  async submit(heardText: string): Promise<'retry' | 'next' | 'done'> {
    const step = this.current
    if (step.type !== 'recite') throw new Error('Kein Vortragsschritt')
    const ayat = await this.deps.getAyat(step.ayat)
    const words = ayat.flatMap((a) => a.words.map((w) => ({ key: a.key, pos: w.pos, iml: w.iml })))
    const result = checkRecitation(words.map((w) => w.iml), heardText)
    this.lastResult = result
    this.lastMistakeIds = []
    if (result.empty) return 'retry'
    this.stepErrors.set(this.index, result.hasErrors)
    if (!result.hasErrors) return this.advance()
    if (step.page !== undefined) this.pageErrors.set(step.page, true)
    const date = this.deps.today()
    const ms: MistakeRecord[] = []
    result.perWord.forEach((s, i) => {
      if (s !== 'ok') ms.push({ ayah: words[i].key, wordPos: words[i].pos, date, status: s })
    })
    for (const i of result.extraAfter) {
      const w = words[Math.max(0, i)]
      ms.push({ ayah: w.key, wordPos: w.pos, date, status: 'wrong' })
    }
    this.lastMistakeIds = await repo.addMistakes(ms)
    return 'retry'
  }

  /** „Das war richtig“: Erkennung hat sich geirrt. */
  async acceptAsCorrect(): Promise<'next' | 'done'> {
    await repo.removeMistakes(this.lastMistakeIds)
    this.lastMistakeIds = []
    this.stepErrors.set(this.index, false)
    const step = this.current
    if (step.type === 'recite' && step.page !== undefined) this.pageErrors.delete(step.page)
    return this.advance()
  }

  /** Weiter ohne Prüfung (Mikrofon/Erkennung nicht verfügbar): zählt weder als bestanden noch als Fehler. */
  async skipUnchecked(): Promise<'next' | 'done'> {
    const step = this.current
    this.stepErrors.delete(this.index)
    if (step.type === 'recite' && step.page !== undefined && !this.pageErrors.get(step.page)) this.skippedPages.add(step.page)
    return this.advance()
  }

  /** Weiter zum nächsten Schritt (auch nach Fehlern). */
  async advance(): Promise<'next' | 'done'> {
    this.lastResult = null
    if (this.index < this.deps.steps.length - 1) {
      this.index++
      return 'next'
    }
    await this.finish()
    return 'done'
  }

  private async finish(): Promise<void> {
    const { kind, today, meta } = this.deps
    const date = today()
    if (kind === 'sabaq') {
      const portion = this.deps.portion
      const finalOk = this.stepErrors.get(this.deps.steps.length - 1) === false
      if (portion && finalOk) {
        const existing = await repo.getPages()
        const keys = [...new Set(this.deps.steps.flatMap((s) => s.ayat))]
        const ayat = await this.deps.getAyat(keys)
        await repo.putPages(promoteLearned(portion, ayat, existing, date))
        await repo.setPortion(null)
        const known = new Set((await repo.getPages()).filter((p) => !p.range).map((p) => p.page))
        const cursor = advanceCursor(portion.to, meta, known)
        if (cursor) await repo.saveSettings({ cursor })
      }
    } else {
      for (const p of this.deps.pages ?? []) {
        const visited = this.deps.steps.some((s) => s.type === 'recite' && s.page === p.page)
        if (visited && !this.skippedPages.has(p.page)) await repo.putPage(reviewed(p, this.pageErrors.get(p.page) ?? false, date))
      }
    }
    if (this.deps.countsAsStation !== false) await repo.markStationDone(date, kind, this.deps.minutes)
    this.finished = true
  }
}
