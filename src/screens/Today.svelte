<script lang="ts">
  import DayRing from '../components/DayRing.svelte'
  import WeekBar from '../components/WeekBar.svelte'
  import Station from '../components/Station.svelte'
  import Learn from './Learn.svelte'
  import { t, getLang, type MessageKey } from '../lib/i18n'
  import { today as todayFn } from '../lib/date'
  import { loadMeta, parseKey } from '../lib/quran/data'
  import type { Meta } from '../lib/quran/types'
  import { planDay, type DayPlan, type Station as PlanStation } from '../lib/plan/day-plan'
  import { streak } from '../lib/plan/streak'
  import { repo } from '../lib/store/repo'
  import type { DayLog, PageState, Settings, StationKind } from '../lib/store/types'
  import { ensurePortion, stationSteps } from '../lib/session/build'
  import type { Step } from '../lib/session/steps'

  let date = $state(todayFn())
  let settings = $state<Settings | null>(null)
  let pages = $state<PageState[]>([])
  let days = $state<DayLog[]>([])
  let plan = $state<DayPlan | null>(null)
  let meta = $state<Meta | null>(null)
  let open = $state<{ station: PlanStation; steps: Step[] } | null>(null)

  async function load() {
    date = todayFn()
    settings = await repo.getSettings()
    pages = await repo.getPages()
    days = await repo.getDays()
    try {
      meta = await loadMeta()
    } catch (e) {
      console.warn('Metadaten nicht geladen', e)
    }
    let portion = null
    try {
      portion = await ensurePortion(settings, pages, date)
    } catch (e) {
      console.warn('Neue Portion nicht vorbereitet', e) // z. B. offline: Festigen/Wiederholen gehen trotzdem
      portion = await repo.getPortion()
    }
    plan = planDay(pages, portion, settings, date)
  }
  load()

  // App über Mitternacht offen gelassen: beim Zurückkehren auf den neuen Tag umschalten
  $effect(() => {
    const onVisible = () => { if (document.visibilityState !== 'hidden' && todayFn() !== date) load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  })

  const doneToday = $derived(new Set(days.find((d) => d.date === date)?.done ?? []))
  const minutesToday = $derived(days.find((d) => d.date === date)?.minutes ?? 0)
  const activeDays = $derived(new Set(days.filter((d) => d.done.length).map((d) => d.date)))
  const streakN = $derived(streak(days, date))
  const stations = $derived(plan?.stations ?? [])
  const currentIdx = $derived(stations.findIndex((s) => !doneToday.has(s.kind)))
  const left = $derived(stations.filter((s) => !doneToday.has(s.kind)).length)
  const allDone = $derived(!!plan && currentIdx === -1)

  const NAME: Record<StationKind, MessageKey> = { manzil: 'stationManzil', sabqi: 'stationSabqi', sabaq: 'stationSabaq' }
  const offsets = [34, 8, 40, 16]

  function suraName(n: number): string {
    const s = meta?.suras[n - 1]
    return s ? (getLang() === 'ar' ? s.nameAr : s.nameSimple) : String(n)
  }
  function detail(s: PlanStation): string {
    const min = t('minutes', { n: s.minutes })
    if (s.kind === 'sabaq') {
      if (!s.portion) return t('allLearned')
      const [sura, a] = parseKey(s.portion.from)
      const [, b] = parseKey(s.portion.to)
      return `${suraName(sura)} ${a === b ? a : `${a}–${b}`} · ${min}`
    }
    const ps = s.pages ?? []
    return `${ps.length === 1 ? t('pageOne', { a: ps[0] }) : t('pagesCount', { n: ps.length })} · ${min}`
  }

  async function start(s: PlanStation) {
    if (!settings) return
    try {
      const steps = await stationSteps(s, $state.snapshot(pages), settings)
      if (steps.length) open = { station: s, steps }
    } catch (e) {
      console.warn('Station nicht geöffnet', e)
    }
  }
</script>

{#if open}
  <Learn
    kind={open.station.kind}
    steps={open.steps}
    minutes={open.station.minutes}
    portion={$state.snapshot(open.station.portion) ?? null}
    pages={$state.snapshot(pages)}
    onclose={() => { open = null; load() }}
  />
{/if}

<header>
  <h1>{t('tabToday')}</h1>
  <span class="pill">☀ {t('streakDays', { n: streakN })}</span>
</header>
<WeekBar {activeDays} today={date} />

{#if settings}
  <div class="daybar">
    <DayRing done={minutesToday} total={settings.dailyMinutes} />
    <p>
      {#if allDone}<b>{t('dayDone')}</b>{t('dayDoneSub', { n: streakN })}
      {:else}<b>{left === 1 ? t('stepLeft') : t('stepsLeft', { n: left })}</b>{t('dayDoneHint')}{/if}
    </p>
  </div>
{/if}

<div class="path">
  {#each stations as s, i (s.kind)}
    <Station
      state={doneToday.has(s.kind) ? 'done' : i === currentIdx ? 'current' : 'upcoming'}
      title={t(NAME[s.kind])}
      detail={detail(s)}
      icon={doneToday.has(s.kind) ? '✓' : i === currentIdx ? '▶' : String(i + 1)}
      offset={offsets[i % offsets.length]}
      onclick={s.kind === 'sabaq' && !s.portion ? undefined : () => start(s)}
    />
  {/each}
  {#if plan}
    <Station
      state={allDone ? 'done' : 'upcoming'}
      title={t('dayDone')}
      detail={t('dayDoneSub', { n: streakN + (allDone || doneToday.size ? 0 : 1) })}
      icon="★"
      offset={offsets[stations.length % offsets.length]}
    />
  {/if}
</div>

<style>
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  h1 { color: var(--gold); margin: 0; font-size: 28px; }
  .pill { background: var(--surface); color: var(--gold); border-radius: 20px; padding: 5px 12px; font-weight: 700; font-size: 15px; }
  .daybar { display: flex; align-items: center; gap: 14px; margin: 18px 0 6px; }
  .daybar p { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.35; }
  .daybar b { display: block; color: var(--ink); font-size: 17px; }
  .path { margin-top: 8px; }
</style>
