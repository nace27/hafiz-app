<script lang="ts">
  import MushafGrid from '../components/MushafGrid.svelte'
  import Learn from './Learn.svelte'
  import { t, getLang } from '../lib/i18n'
  import { today as todayFn } from '../lib/date'
  import { loadMeta, loadPage, parseKey } from '../lib/quran/data'
  import type { Meta } from '../lib/quran/types'
  import { pageOf, pageStatus } from '../lib/plan/pages'
  import { streak } from '../lib/plan/streak'
  import { weakSpots, type WeakSpot } from '../lib/plan/weak'
  import { repo } from '../lib/store/repo'
  import type { DayLog, PageState, Portion } from '../lib/store/types'
  import { reviewSteps, type Step } from '../lib/session/steps'

  let date = $state(todayFn())
  let meta = $state<Meta | null>(null)
  let pages = $state<PageState[]>([])
  let days = $state<DayLog[]>([])
  let portion = $state<Portion | null>(null)
  let spots = $state<WeakSpot[]>([])
  let open = $state<Step[] | null>(null)

  async function load() {
    date = todayFn()
    meta = await loadMeta()
    pages = await repo.getPages()
    days = await repo.getDays()
    portion = await repo.getPortion()
    spots = weakSpots(await repo.getMistakes(), date)
  }
  load()

  const byPage = $derived(new Map(pages.map((p) => [p.page, p])))
  const portionPages = $derived(new Set(portion?.pages ?? []))
  const status = (n: number) => pageStatus(byPage.get(n), portionPages, n)
  const learnedCount = $derived(pages.length)
  const juzDone = $derived.by(() => {
    if (!meta) return 0
    let n = 0
    for (let j = 1; j <= 30; j++) {
      const end = j < 30 ? meta.juzStartPage[j + 1] - 1 : 604
      let all = true
      for (let p = meta.juzStartPage[j]; p <= end && all; p++) all = status(p) === 'solid'
      if (all) n++
    }
    return n
  })
  const hours = $derived(Math.round(days.reduce((s, d) => s + d.minutes, 0) / 6) / 10)

  function suraName(n: number) {
    const s = meta?.suras[n - 1]
    return s ? (getLang() === 'ar' ? s.nameAr : s.nameSimple) : String(n)
  }
  function spotLabel(s: WeakSpot) {
    const [, a] = parseKey(s.from)
    const [, b] = parseKey(s.to)
    return a === b ? t('ayahOne', { sura: suraName(s.sura), a }) : t('ayahRange', { sura: suraName(s.sura), a, b })
  }
  async function practice(s: WeakSpot) {
    if (!meta) return
    const page = await loadPage(pageOf(s.from, meta))
    open = reviewSteps([{ page, range: { from: s.from, to: s.to } }])
  }
</script>

{#if open}
  <Learn kind="manzil" steps={open} minutes={0} pages={$state.snapshot(pages)} countsAsStation={false} onclose={() => { open = null; load() }} />
{/if}

<header>
  <h1>{t('tabMushaf')}</h1>
  <span class="pill">{learnedCount} / 604</span>
</header>

{#if meta}
  <MushafGrid {meta} {status} />
  <div class="legend"><span>{t('juzShort', { n: 1 })}</span><span>{t('juzShort', { n: 30 })}</span></div>
{/if}
<div class="keys">
  <span><i class="solid"></i>{t('keySolid')}</span>
  <span><i class="inProgress"></i>{t('keyProgress')}</span>
  <span><i class="shaky"></i>{t('keyShaky')}</span>
</div>

<div class="stats">
  <div><b>{juzDone}</b>{t('statJuz')}</div>
  <div><b>{streak(days, date)}</b>{t('statStreak')}</div>
  <div><b>{hours}</b>{t('statHours')}</div>
</div>

<section class="weak">
  <h2>{t('weakTitle')}</h2>
  {#each spots as s (s.from)}
    <button onclick={() => practice(s)}><span>{spotLabel(s)}</span><span class="err">{t('weakErrors', { n: s.count })}</span></button>
  {:else}
    <p>{t('weakEmpty')}</p>
  {/each}
</section>

<style>
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
  h1 { color: var(--gold); margin: 0; font-size: 28px; }
  .pill { background: var(--surface); color: var(--gold); border-radius: 20px; padding: 5px 12px; font-weight: 700; }
  .legend { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; margin-top: 6px; }
  .keys { display: flex; gap: 14px; color: var(--muted); font-size: 13px; margin-top: 8px; }
  .keys i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-inline-end: 5px; vertical-align: middle; }
  .solid { background: var(--gold); } .inProgress { background: var(--teal); } .shaky { background: var(--shaky); }
  .stats { display: flex; gap: 10px; margin-top: 18px; }
  .stats div { flex: 1; background: var(--surface); border-radius: 14px; padding: 10px 12px; color: var(--muted); font-size: 13px; }
  .stats b { display: block; font-family: 'Reem Kufi', sans-serif; font-size: 24px; color: var(--gold); }
  .weak { margin-top: 18px; background: var(--card); color: var(--card-ink); border-radius: 16px; padding: 6px 0; }
  .weak h2 { font-size: 16px; margin: 10px 14px 6px; color: var(--card-ink); }
  .weak button { display: flex; justify-content: space-between; width: 100%; background: none; border: 0; border-top: 1px solid color-mix(in srgb, var(--card-ink) 12%, transparent); padding: 12px 14px; font-size: 15px; color: var(--card-ink); text-align: start; }
  .weak .err { color: #c4513f; font-weight: 700; }
  .weak p { margin: 6px 14px 12px; color: color-mix(in srgb, var(--card-ink) 65%, transparent); }
</style>
