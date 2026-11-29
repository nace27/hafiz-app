<script lang="ts">
  import { t, type MessageKey } from '../lib/i18n'
  import { addDays } from '../lib/date'
  let { activeDays, today }: { activeDays: Set<string>; today: string } = $props()

  const week = $derived.by(() => {
    const [y, m, d] = today.split('-').map(Number)
    const dow = (new Date(y, m - 1, d).getDay() + 6) % 7 // 0 = Montag
    const monday = addDays(today, -dow)
    return Array.from({ length: 7 }, (_, i) => ({ date: addDays(monday, i), label: t(`wd${i}` as MessageKey) }))
  })
</script>

<div class="week">
  {#each week as d (d.date)}
    <div><b class:y={activeDays.has(d.date)} class:t={d.date === today && !activeDays.has(d.date)}></b>{d.label}</div>
  {/each}
</div>

<style>
  .week { display: flex; gap: 6px; font-size: 11px; color: var(--muted); }
  .week div { flex: 1; text-align: center; }
  b { display: block; height: 7px; border-radius: 4px; background: var(--lock); margin-bottom: 4px; }
  b.y { background: var(--gold); }
  b.t { outline: 2px dashed var(--gold); outline-offset: -2px; }
</style>
