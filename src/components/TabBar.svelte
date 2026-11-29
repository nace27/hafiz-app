<script lang="ts">
  import { t } from '../lib/i18n'

  type Tab = 'today' | 'mushaf' | 'profile'
  let { tab = $bindable<Tab>('today') }: { tab?: Tab } = $props()

  const tabs: { id: Tab; label: () => string }[] = [
    { id: 'today', label: () => t('tabToday') },
    { id: 'mushaf', label: () => t('tabMushaf') },
    { id: 'profile', label: () => t('tabProfile') },
  ]
</script>

<nav>
  {#each tabs as item (item.id)}
    <button class:on={tab === item.id} aria-current={tab === item.id ? 'page' : undefined} onclick={() => (tab = item.id)}>
      <i aria-hidden="true"></i>{item.label()}
    </button>
  {/each}
</nav>

<style>
  nav {
    position: fixed; inset-inline: 0; bottom: 0;
    display: flex; justify-content: space-around;
    background: var(--surface);
    padding: 8px 0 calc(12px + env(safe-area-inset-bottom));
  }
  button {
    background: none; border: 0; min-width: 84px; padding: 6px 8px;
    font-size: 14px; font-weight: 600; color: var(--muted);
  }
  button.on { color: var(--gold); }
  i { display: block; width: 26px; height: 26px; margin: 0 auto 4px; border-radius: 8px; border: 2.5px solid currentColor; }
  button.on i { background: currentColor; }
</style>
