<script lang="ts">
  import { t, setLang, getLang, type Lang } from '../lib/i18n'
  import { applyTheme, type ThemeSetting } from '../lib/theme'
  import { today } from '../lib/date'
  import { loadMeta } from '../lib/quran/data'
  import type { AyahKey, Meta } from '../lib/quran/types'
  import { repo } from '../lib/store/repo'
  import type { AllData, Settings } from '../lib/store/types'
  import { backupFileName, exportBackup, readBackup, shareOrDownload } from '../lib/backup'
  import { MODELS, ACTIVE_MODEL } from '../lib/asr/model-config'
  import { getRecognizer, loadRecognizer } from '../lib/asr/recognizer'

  let settings = $state<Settings | null>(null)
  let meta = $state<Meta | null>(null)
  let sura = $state(67)
  let aya = $state(1)
  let pending = $state<{ data: AllData; date: string; pages: number; days: number } | null>(null)
  let note = $state<string | null>(null)
  let modelState = $state<'none' | 'loading' | 'ready'>(getRecognizer() ? 'loading' : 'none')
  let modelPct = $state(0)

  async function load() {
    settings = await repo.getSettings()
    const [s, a] = settings.cursor.split(':').map(Number)
    sura = s
    aya = a
    meta = await loadMeta()
  }
  load()
  getRecognizer()?.then(() => (modelState = 'ready')).catch(() => (modelState = 'none'))

  async function save(p: Partial<Settings>) {
    settings = await repo.saveSettings(p)
  }
  function chooseLang(l: Lang) {
    setLang(l)
    void save({ lang: l })
  }
  function chooseTheme(th: ThemeSetting) {
    applyTheme(th)
    void save({ theme: th })
  }
  async function saveStart() {
    if (!meta) return
    const max = meta.suras[sura - 1]?.ayat ?? 1
    const cursor = `${sura}:${Math.min(Math.max(1, aya), max)}` as AyahKey
    await save({ cursor })
    await repo.setPortion(null) // neue Portion ab dem neuen Startpunkt
    note = t('save') + ' ✓'
  }

  async function doExport() {
    await shareOrDownload(await exportBackup(), backupFileName(today()))
  }
  async function onFile(e: Event) {
    note = null
    const f = (e.currentTarget as HTMLInputElement).files?.[0]
    if (!f) return
    const r = await readBackup(f)
    if (!r.ok) {
      note = t(r.reason === 'newerVersion' ? 'backupNewer' : 'backupBroken')
      return
    }
    pending = { data: r.data, date: r.summary.exportedAt.slice(0, 10), pages: r.summary.pages, days: r.summary.days }
  }
  async function applyBackup() {
    if (!pending) return
    try {
      await repo.replaceAll($state.snapshot(pending.data) as AllData)
    } catch (e) {
      console.warn('Sicherung nicht übernommen', e)
      pending = null
      note = t('backupBroken')
      return
    }
    pending = null
    await load()
    setLang(settings!.lang)
    applyTheme(settings!.theme)
    note = t('backupDone')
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

  const themes: [ThemeSetting, 'themeAuto' | 'themeLight' | 'themeDark'][] = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']]
</script>

<h1>{t('tabProfile')}</h1>

{#if settings}
  <section>
    <h2>{t('language')}</h2>
    <div class="choices">
      <button class:on={getLang() === 'ar'} onclick={() => chooseLang('ar')} lang="ar">العربية</button>
      <button class:on={getLang() === 'de'} onclick={() => chooseLang('de')} lang="de">Deutsch</button>
    </div>
  </section>

  <section>
    <h2>{t('theme')}</h2>
    <div class="choices">
      {#each themes as [th, key] (th)}
        <button class:on={settings.theme === th} onclick={() => chooseTheme(th)}>{t(key)}</button>
      {/each}
    </div>
  </section>

  <section>
    <h2>{t('dailyTime')}</h2>
    <div class="choices">
      {#each [15, 30, 45, 60] as m (m)}
        <button class:on={settings.dailyMinutes === m} onclick={() => save({ dailyMinutes: m })}>{t('minutes', { n: m })}</button>
      {/each}
    </div>
  </section>

  <section>
    <h2>{t('startPoint')}</h2>
    <div class="start">
      <label>{t('sura')}
        <select bind:value={sura}>
          {#each meta?.suras ?? [] as s (s.n)}<option value={s.n}>{s.n}. {getLang() === 'ar' ? s.nameAr : s.nameSimple}</option>{/each}
        </select>
      </label>
      <label>{t('aya')} <input type="number" min="1" max={meta?.suras[sura - 1]?.ayat ?? 1} bind:value={aya} /></label>
      <button class="secondary" onclick={saveStart}>{t('save')}</button>
    </div>
  </section>

  <section>
    <h2>{t('obModel')}</h2>
    {#if modelState === 'ready'}<p class="muted">✓</p>
    {:else if modelState === 'loading'}<p class="muted">{t('modelLoading', { p: modelPct })}</p>
    {:else}
      <p class="muted">{t('obModelHint', { mb: MODELS[ACTIVE_MODEL].sizeMb })}</p>
      <button class="secondary" onclick={loadModel}>{t('loadModel')}</button>
    {/if}
  </section>

  <section>
    <h2>{t('backupTitle')}</h2>
    <p class="muted">{t('backupHint')}</p>
    <div class="choices">
      <button class="secondary" onclick={doExport}>{t('backupSave')}</button>
      <label class="file secondary">{t('backupLoad')}<input type="file" accept="application/json,.json" aria-label={t('backupLoad')} onchange={onFile} /></label>
    </div>
    {#if pending}
      <div class="confirm" role="alertdialog">
        <p>{t('backupConfirm', { date: pending.date, pages: pending.pages, days: pending.days })}</p>
        <div class="choices">
          <button class="primary" onclick={applyBackup}>{t('backupApply')}</button>
          <button class="secondary" onclick={() => (pending = null)}>{t('cancel')}</button>
        </div>
      </div>
    {/if}
  </section>

  {#if note}<p class="note" role="status">{note}</p>{/if}

  <section>
    <h2>{t('sources')}</h2>
    <p class="muted small">{t('sourcesText')}</p>
  </section>
{/if}

<style>
  h1 { color: var(--gold); margin: 0 0 8px; font-size: 28px; }
  h2 { font-size: 17px; margin: 0 0 10px; }
  section { background: var(--surface); border-radius: 16px; padding: 14px; margin-top: 14px; }
  .choices { display: flex; flex-wrap: wrap; gap: 10px; }
  .choices button, .file { flex: 1; min-width: 90px; border: 0; border-radius: 14px; padding: 12px 10px; font-weight: 700; background: var(--bg); color: var(--ink); box-shadow: 0 4px 0 var(--lock-d); text-align: center; }
  .choices button.on { background: var(--gold); color: #16233f; box-shadow: 0 4px 0 var(--gold-d); }
  .primary { background: var(--gold) !important; color: #16233f !important; }
  .secondary { border: 0; border-radius: 14px; padding: 12px 14px; font-weight: 700; background: var(--bg); color: var(--ink); box-shadow: 0 4px 0 var(--lock-d); }
  .file { position: relative; cursor: pointer; }
  .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .start { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
  .start label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); font-size: 14px; }
  select, input[type='number'] { font: inherit; padding: 10px; border-radius: 12px; border: 1px solid var(--lock); background: var(--bg); color: var(--ink); }
  input[type='number'] { width: 90px; }
  .muted { color: var(--muted); margin: 0 0 10px; }
  .small { font-size: 13px; }
  .confirm { margin-top: 12px; background: var(--card); color: var(--card-ink); border-radius: 14px; padding: 12px; }
  .confirm .secondary { background: transparent; color: var(--card-ink); box-shadow: inset 0 0 0 2px var(--lock-d); }
  .note { background: var(--surface); padding: 10px 14px; border-radius: 12px; margin-top: 14px; }
</style>
