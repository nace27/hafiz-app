<script lang="ts">
  import { t } from '../lib/i18n'
  let { done, total }: { done: number; total: number } = $props()
  const C = 2 * Math.PI * 27
  const frac = $derived(Math.min(1, total ? done / total : 0))
</script>

<div class="ring" role="img" aria-label={`${done} ${t('ringOf', { n: total })}`}>
  <svg width="68" height="68" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="none" stroke-width="7" stroke-linecap="round" transform="rotate(-90 32 32)">
      <circle cx="32" cy="32" r="27" stroke="var(--lock)" />
      <circle cx="32" cy="32" r="27" stroke="var(--gold)" stroke-dasharray={C} stroke-dashoffset={C * (1 - frac)} />
    </g>
  </svg>
  <span><b>{done}</b><small>{t('ringOf', { n: total })}</small></span>
</div>

<style>
  .ring { position: relative; width: 68px; height: 68px; flex: none; }
  span { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; }
  b { font-size: 18px; }
  small { font-size: 8.5px; color: var(--muted); margin-top: 2px; text-align: center; max-width: 52px; }
</style>
