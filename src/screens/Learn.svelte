<script lang="ts">
  import { onDestroy } from 'svelte'
  import AyahText from '../components/AyahText.svelte'
  import { t } from '../lib/i18n'
  import { today } from '../lib/date'
  import { getAyah, loadMeta } from '../lib/quran/data'
  import { ayahAudioUrl, playSequence, stopAudio, wordAudioUrl } from '../lib/quran/audio'
  import type { Ayah, AyahKey, Meta } from '../lib/quran/types'
  import { createRecorder, type MicError } from '../lib/asr/recorder'
  import { isSilent, toMono16k } from '../lib/asr/audio'
  import { getRecognizer, loadRecognizer } from '../lib/asr/recognizer'
  import { StationRunner } from '../lib/session/runner.svelte'
  import type { Step } from '../lib/session/steps'
  import type { PageState, Portion, StationKind } from '../lib/store/types'
  import { repo } from '../lib/store/repo'

  let { kind, steps, minutes, portion = null, pages = [], countsAsStation = true, onclose }: {
    kind: StationKind
    steps: Step[]
    minutes: number
    portion?: Portion | null
    pages?: PageState[]
    countsAsStation?: boolean
    onclose: (finished: boolean) => void
  } = $props()

  const dev = new URLSearchParams(location.search).has('dev')
  const getAyat = (keys: AyahKey[]) => Promise.all(keys.map(getAyah))

  let runner = $state<StationRunner | null>(null)
  let ayat = $state<Ayah[]>([])
  let listened = $state(0)
  let phase = $state<'idle' | 'recording' | 'checking' | 'result'>('idle')
  let message = $state<string | null>(null)
  let justCorrect = $state(false)
  let sabaqLearned = $state<boolean | null>(null)
  let modelProgress = $state<number | null>(null)
  /** Erkennung: 'none' = noch nicht geladen → Vortragen wartet, statt still 140 MB zu laden */
  let modelState = $state<'none' | 'ready'>(getRecognizer() ? 'ready' : 'none')
  let micBlocked = $state(false)
  let revealed = $state(false)
  const recorder = createRecorder()

  loadMeta().then((meta: Meta) => {
    runner = new StationRunner({ kind, steps, minutes, getAyat, today: () => today(), meta, portion, pages, countsAsStation })
  })

  const step = $derived(runner?.current)
  $effect(() => {
    const s = step
    if (!s) return
    let cancelled = false
    getAyat(s.ayat).then((a) => { if (!cancelled) ayat = a })
    return () => { cancelled = true }
  })

  onDestroy(stopAudio)

  async function playAyat() {
    if (await playSequence(ayat.map((a) => ayahAudioUrl(a.sura, a.aya)))) listened++
  }
  const playWord = (a: Ayah, pos: number) => void playSequence([wordAudioUrl(a.sura, a.aya, pos)])

  function resetStepUi() {
    listened = 0
    revealed = false
    phase = 'idle'
    message = null
  }

  /** praised = der Vortrag war fehlerfrei (oder als richtig bestätigt) */
  async function after(outcome: 'retry' | 'next' | 'done', praised = false) {
    if (outcome === 'retry') { phase = 'result'; return }
    justCorrect = praised
    resetStepUi()
    if (outcome === 'done') finish()
  }

  async function finish() {
    if (kind === 'sabaq') sabaqLearned = (await repo.getPortion()) === null
  }

  async function toggleRecord() {
    message = null
    justCorrect = false
    if (phase === 'recording') {
      const blob = await recorder.stop()
      await check(await blob.arrayBuffer())
      return
    }
    try {
      await recorder.start()
      phase = 'recording'
    } catch (e) {
      micBlocked = true
      message = t((e as MicError) === 'denied' ? 'micDenied' : 'micUnavailable')
    }
  }

  async function loadModel() {
    modelProgress = 0
    try {
      await loadRecognizer((p) => (modelProgress = Math.round(p * 100)))
      modelState = 'ready'
    } catch {
      message = t('checkFailed')
    } finally {
      modelProgress = null
    }
  }

  async function check(buf: ArrayBuffer) {
    phase = 'checking'
    justCorrect = false
    try {
      const recognizer = getRecognizer()
      if (!recognizer) throw new Error('Erkennung nicht geladen')
      const audio = await toMono16k(buf)
      if (isSilent(audio)) {
        phase = 'idle'
        message = t('nothingHeard')
        return
      }
      const text = await (await recognizer).transcribe(audio)
      const outcome = await runner!.submit(text)
      if (runner!.lastResult?.empty) {
        phase = 'idle'
        message = t('nothingHeard')
        return
      }
      await after(outcome, outcome !== 'retry')
    } catch (e) {
      console.warn('Prüfung fehlgeschlagen', e)
      phase = 'idle'
      message = t('checkFailed')
    }
  }

  const skip = async () => after(await runner!.skipUnchecked())

  async function onTestFile(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0]
    if (f) await check(await f.arrayBuffer())
  }

  const again = () => { phase = 'idle'; runner!.lastResult = null }
  const next = async () => after(await runner!.advance())
  const accept = async () => after(await runner!.acceptAsCorrect(), true)
  const playMine = () => { const u = recorder.lastUrl(); if (u) void playSequence([u]) }

  const stationName = $derived(t(kind === 'manzil' ? 'stationManzil' : kind === 'sabqi' ? 'stationSabqi' : 'stationSabaq'))
</script>

<section class="learn" aria-label={stationName}>
  <header>
    <button class="x" aria-label={t('close')} onclick={() => onclose(!!runner?.finished)}>✕</button>
    <div>
      <h2>{stationName}</h2>
      {#if runner && !runner.finished}<p class="muted">{t('stepOf', { n: runner.index + 1, m: runner.total })}</p>{/if}
    </div>
  </header>

  {#if runner?.finished}
    <div class="done">
      <div class="medal" aria-hidden="true">✓</div>
      <h3>{t('stationDone')}</h3>
      {#if sabaqLearned === true}<p class="ok">{t('portionLearned')}</p>{/if}
      {#if sabaqLearned === false}<p class="muted">{t('portionAgain')}</p>{/if}
      <button class="primary" onclick={() => onclose(true)}>{t('continue')}</button>
    </div>
  {:else if step}
    <p class="mode">
      {step.type === 'listen' ? t('listenTitle') : step.hidden ? t('withoutText') : t('withText')}
    </p>

    {#if justCorrect}<p class="ok">{t('allCorrect')}</p>{/if}

    <AyahText {ayat} hidden={step.type === 'recite' && step.hidden && !revealed} result={phase === 'result' ? runner?.lastResult : null} onword={playWord} />

    {#if message}<p class="msg" role="alert">{message}</p>{/if}

    {#if step.type === 'listen'}
      <div class="actions">
        <button class="primary" onclick={playAyat}>{t('listen')}</button>
        <p class="muted">{t('listenCount', { n: listened, m: step.times })}</p>
        <button class="secondary" onclick={async () => after(await runner!.listened())}>{t('next')}</button>
      </div>
    {:else if phase === 'result'}
      <p class="msg">{t('mistakesFound')}</p>
      <div class="actions grid">
        <button class="primary" onclick={again}>{t('again')}</button>
        <button class="secondary" onclick={next}>{t('next')}</button>
        <button class="secondary" onclick={accept}>{t('acceptCorrect')}</button>
        <button class="secondary" onclick={playMine}>{t('playMine')}</button>
      </div>
    {:else}
      <div class="actions">
        {#if modelState === 'none'}
          <p class="msg">{modelProgress !== null ? t('modelLoading', { p: modelProgress }) : t('modelNeeded')}</p>
          <button class="secondary" disabled={modelProgress !== null} onclick={loadModel}>{t('loadModel')}</button>
        {/if}
        <button class="primary big" class:rec={phase === 'recording'} disabled={phase === 'checking' || modelState === 'none'} onclick={toggleRecord}>
          {phase === 'recording' ? t('reciteStop') : t('reciteStart')}
        </button>
        {#if phase === 'checking'}<p class="muted">{t('checking')}</p>{/if}
        <button class="secondary" onclick={playAyat}>{t('listen')}</button>
        {#if step.hidden}
          <button class="secondary" onclick={() => (revealed = !revealed)}>{revealed ? t('hideText') : t('showText')}</button>
        {/if}
        {#if (micBlocked || modelState === 'none') && phase !== 'recording'}
          <button class="secondary" onclick={skip}>{t('skipUnchecked')}</button>
        {/if}
        {#if dev}<label class="muted">{t('testFile')} <input type="file" accept="audio/*" onchange={onTestFile} /></label>{/if}
      </div>
    {/if}
  {/if}
</section>

<style>
  .learn { position: fixed; inset: 0; z-index: 10; background: var(--bg); overflow-y: auto; padding: 16px 18px 40px; max-width: 640px; margin: 0 auto; }
  header { display: flex; gap: 12px; align-items: center; }
  h2 { margin: 0; color: var(--gold); font-size: 24px; }
  .x { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--surface); font-size: 18px; }
  .muted { color: var(--muted); margin: 0; font-size: 15px; }
  .mode { margin: 18px 0 4px; font-weight: 600; color: var(--muted); }
  .ok { color: var(--teal); font-weight: 700; margin: 6px 0; }
  .msg { color: var(--ink); background: var(--surface); padding: 10px 12px; border-radius: 12px; }
  .actions { display: flex; flex-direction: column; gap: 12px; align-items: stretch; margin-top: 18px; }
  .actions.grid { display: grid; grid-template-columns: 1fr 1fr; }
  .primary, .secondary { border-radius: 16px; padding: 14px 16px; font-weight: 700; font-size: 18px; border: 0; }
  .primary { background: var(--gold); color: #16233f; box-shadow: 0 5px 0 var(--gold-d); }
  .primary.big { padding: 20px; font-size: 21px; }
  .primary.rec { background: var(--shaky); box-shadow: 0 5px 0 #a5483a; color: #fff; }
  .secondary { background: var(--surface); color: var(--ink); box-shadow: 0 4px 0 var(--lock-d); }
  button:active { transform: translateY(3px); box-shadow: none; }
  button:disabled { opacity: 0.5; }
  .done { text-align: center; margin-top: 18vh; }
  .medal { width: 96px; height: 90px; margin: 0 auto; border-radius: 50%; background: var(--teal); box-shadow: 0 7px 0 var(--teal-d); color: #fff; font-size: 44px; display: flex; align-items: center; justify-content: center; }
  .done h3 { font-size: 26px; margin: 22px 0; }
</style>
