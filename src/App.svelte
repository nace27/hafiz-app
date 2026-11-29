<script lang="ts">
  import TabBar from './components/TabBar.svelte'
  import Today from './screens/Today.svelte'
  import Mushaf from './screens/Mushaf.svelte'
  import { t, getLang, dirOf } from './lib/i18n'

  let tab = $state<'today' | 'mushaf' | 'profile'>('today')

  $effect(() => {
    const l = getLang()
    document.documentElement.lang = l
    document.documentElement.dir = dirOf(l)
  })
</script>

<main>
  {#if tab === 'today'}
    <Today />
  {:else if tab === 'mushaf'}
    <Mushaf />
  {:else}
    <h1>{t('tabProfile')}</h1>
  {/if}
</main>
<TabBar bind:tab />

<style>
  main { max-width: 560px; margin: 0 auto; padding: 18px 18px 110px; }
  h1 { color: var(--gold); margin: 0; font-size: 26px; }
</style>
