<script lang="ts">
  import { t, setLang, getLang, type Lang } from '../lib/i18n'
  import { today } from '../lib/date'
  import { loadMeta } from '../lib/quran/data'
  import type { AyahKey, Meta } from '../lib/quran/types'
  import { repo } from '../lib/store/repo'
  import { defaultStart, initialPageStates, surasOfJuz } from '../lib/plan/initial'
  import { MODELS, ACTIVE_MODEL } from '../lib/asr/model-config'
  import { loadRecognizer } from '../lib/asr/recognizer'

  let { onfinish }: { onfinish: () => void } = $props()

  let step = $state(0)
  let meta = $state<Meta | null>(null)
  let juz = $state(new Set<number>([30]))
  let suras = $state(new Set<number>())
  let minutes = $state(30)
  let sura = $state(67)
  let aya = $state(1)
  let modelState = $state<'none' | 'loading' | 'ready'>('none')
  let modelPct = $state(0)
  const date = today()

  loadMeta().then((m) => (meta = m))

  function chooseLang(l: Lang) {
    setLang(l)
  }
  function toggle(set: Set<number>, n: number): Set<number> {
    const s = new Set(set)
    if (s.has(n)) s.delete(n)
    else s.add(n)
    return s
  }
  function toStart() {
    if (!meta) return
    const [s, a] = defaultStart(initialPageStates(juz, suras, meta, date), meta).split(':').map(Number)
    sura = s
    aya = a
    step = 3
  }
  async function loadModel() {
    modelState = 'loading'
    try {
      await loadRecognizer((p) => (modelPct = Math.round(p * 100)))
      modelState = 'ready'
    } catch {
      modelState = 'none'
    }
  }
  async function finish() {
    if (!meta) return
    const max = meta.suras[sura - 1]?.ayat ?? 1
    const cursor = `${sura}:${Math.min(Math.max(1, aya), max)}` as AyahKey
    await repo.putPages(initialPageStates(juz, suras, meta, date))
    await repo.saveSettings({ lang: getLang(), dailyMinutes: minutes, cursor, onboarded: true })
    // Lernstand vor dem automatischen Aufräumen des Browsers schützen (soweit der Browser es erlaubt)
    await navigator.storage?.persist?.().catch(() => false)
    onfinish()
  }
  const suraName = (n: number) => (meta ? (getLang() === 'ar' ? meta.suras[n - 1].nameAr : meta.suras[n - 1].nameSimple) : '')
</script>

<section class="ob">
  {#if step === 0}
    <h1>{t('obWelcome')}</h1>
    <p>{t('obLang')}</p>
    <div class="choices">
      <button class:on={getLang() === 'ar'} lang="ar" onclick={() => chooseLang('ar')}>العربية</button>
      <button class:on={getLang() === 'de'} lang="de" onclick={() => chooseLang('de')}>Deutsch</button>
    </div>
    <button class="primary" onclick={() => (step = 1)}>{t('continue')}</button>
  {:else if step === 1}
    <h1>{t('obKnown')}</h1>
    <p class="muted">{t('obKnownHint')}</p>
    <div class="juzlist">
      {#each Array.from({ length: 30 }, (_, i) => 30 - i) as j (j)}
        <div class="juz">
          <label><input type="checkbox" checked={juz.has(j)} onchange={() => (juz = toggle(juz, j))} aria-label={t('juzShort', { n: j })} /> {t('juzShort', { n: j })}</label>
          {#if meta && !juz.has(j)}
            <details>
              <summary>{t('suras')}</summary>
              {#each surasOfJuz(j, meta) as n (n)}
                <label class="sura"><input type="checkbox" checked={suras.has(n)} onchange={() => (suras = toggle(suras, n))} /> {n}. {suraName(n)}</label>
              {/each}
            </details>
          {/if}
        </div>
      {/each}
    </div>
    <div class="nav">
      <button class="secondary" onclick={() => (step = 0)}>{t('back')}</button>
      <button class="primary" onclick={() => (step = 2)}>{t('continue')}</button>
    </div>
  {:else if step === 2}
    <h1>{t('obTime')}</h1>
    <div class="choices">
      {#each [15, 30, 45, 60] as m (m)}
        <button class:on={minutes === m} onclick={() => (minutes = m)}>{t('minutes', { n: m })}</button>
      {/each}
    </div>
    <div class="nav">
      <button class="secondary" onclick={() => (step = 1)}>{t('back')}</button>
      <button class="primary" onclick={toStart}>{t('continue')}</button>
    </div>
  {:else if step === 3}
    <h1>{t('obStart')}</h1>
    <div class="start">
      <label>{t('sura')}
        <select bind:value={sura}>
          {#each meta?.suras ?? [] as s (s.n)}<option value={s.n}>{s.n}. {suraName(s.n)}</option>{/each}
        </select>
      </label>
      <label>{t('aya')} <input type="number" min="1" max={meta?.suras[sura - 1]?.ayat ?? 1} bind:value={aya} /></label>
    </div>
    <div class="nav">
      <button class="secondary" onclick={() => (step = 2)}>{t('back')}</button>
      <button class="primary" onclick={() => (step = 4)}>{t('continue')}</button>
    </div>
  {:else}
    <h1>{t('obModel')}</h1>
    <p class="muted">{t('obModelHint', { mb: MODELS[ACTIVE_MODEL].sizeMb })}</p>
    {#if modelState === 'none'}
      <button class="secondary" onclick={loadModel}>{t('loadModel')}</button>
    {:else if modelState === 'loading'}
      <progress max="100" value={modelPct}></progress>
      <p class="muted">{t('modelLoading', { p: modelPct })}</p>
    {:else}
      <p>✓</p>
    {/if}
    <div class="tip">
      <b>{t('obInstall')}</b>
      <p>{t('obInstallAndroid')}</p>
      <p>{t('obInstallIos')}</p>
    </div>
    <div class="nav">
      <button class="secondary" onclick={() => (step = 3)}>{t('back')}</button>
      <button class="primary" onclick={finish}>{t('obFinish')}</button>
    </div>
  {/if}
</section>

<style>
  .ob { max-width: 560px; margin: 0 auto; padding: 28px 18px 40px; display: flex; flex-direction: column; gap: 16px; }
  h1 { color: var(--gold); font-size: 28px; margin: 0; }
  p { margin: 0; }
  .muted { color: var(--muted); }
  .choices { display: flex; flex-wrap: wrap; gap: 10px; }
  .choices button { flex: 1; min-width: 100px; border: 0; border-radius: 16px; padding: 16px; font-weight: 700; font-size: 18px; background: var(--surface); box-shadow: 0 5px 0 var(--lock-d); }
  .choices button.on { background: var(--gold); color: #16233f; box-shadow: 0 5px 0 var(--gold-d); }
  .primary, .secondary { border: 0; border-radius: 16px; padding: 15px; font-weight: 700; font-size: 18px; }
  .primary { background: var(--gold); color: #16233f; box-shadow: 0 5px 0 var(--gold-d); }
  .secondary { background: var(--surface); box-shadow: 0 5px 0 var(--lock-d); }
  .nav { display: grid; grid-template-columns: 1fr 2fr; gap: 10px; }
  .juzlist { display: flex; flex-direction: column; gap: 6px; max-height: 52vh; overflow-y: auto; }
  .juz { background: var(--surface); border-radius: 12px; padding: 10px 12px; }
  .juz > label { font-weight: 700; display: flex; gap: 10px; align-items: center; }
  input[type='checkbox'] { width: 22px; height: 22px; accent-color: var(--gold); }
  details { margin-top: 6px; color: var(--muted); }
  .sura { display: flex; gap: 8px; align-items: center; padding: 4px 0; color: var(--ink); }
  .start { display: flex; gap: 10px; flex-wrap: wrap; }
  .start label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
  select, input[type='number'] { font: inherit; padding: 12px; border-radius: 12px; border: 1px solid var(--lock); background: var(--surface); color: var(--ink); }
  input[type='number'] { width: 100px; }
  .tip { background: var(--surface); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; font-size: 15px; }
  progress { width: 100%; }
</style>
