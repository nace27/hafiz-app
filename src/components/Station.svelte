<script lang="ts">
  let { state, title, detail, icon, offset, onclick }: {
    state: 'done' | 'current' | 'upcoming'
    title: string
    detail: string
    icon: string
    offset: number
    onclick?: () => void
  } = $props()
</script>

<div class="row" style:padding-inline-start={`${offset}%`}>
  <button class="st {state}" aria-current={state === 'current' ? 'step' : undefined} aria-label={`${title}: ${detail}`} disabled={!onclick} {onclick}>
    <span aria-hidden="true">{icon}</span>
  </button>
  <div class="lab" class:bubble={state === 'current'}>
    <b>{title}</b>{detail}
  </div>
</div>

<style>
  .row { display: flex; align-items: center; gap: 14px; margin: 14px 0; }
  .st { flex: none; width: 64px; height: 60px; border-radius: 50%; border: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; }
  .done { background: var(--teal); box-shadow: 0 6px 0 var(--teal-d); color: #fff; }
  .current { width: 80px; height: 74px; font-size: 28px; background: var(--gold); color: #16233f; box-shadow: 0 7px 0 var(--gold-d), 0 0 0 8px color-mix(in srgb, var(--gold) 22%, transparent); }
  .upcoming { background: var(--lock); box-shadow: 0 6px 0 var(--lock-d); color: var(--muted); }
  .st:active:not(:disabled) { transform: translateY(4px); box-shadow: none; }
  .st:disabled { cursor: default; }
  .lab { font-size: 14px; line-height: 1.3; color: var(--muted); }
  .lab b { display: block; color: var(--ink); font-size: 16px; }
  .bubble { background: var(--card); color: var(--card-ink); padding: 8px 12px; border-radius: 14px; box-shadow: 0 4px 0 var(--gold-d); }
  .bubble b { color: var(--card-ink); }
</style>
