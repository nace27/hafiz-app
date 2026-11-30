<script lang="ts">
  import TabBar from './components/TabBar.svelte'
  import Today from './screens/Today.svelte'
  import Mushaf from './screens/Mushaf.svelte'
  import Profile from './screens/Profile.svelte'
  import Onboarding from './screens/Onboarding.svelte'
  import { setLang } from './lib/i18n'
  import { applyTheme } from './lib/theme'
  import { repo } from './lib/store/repo'
  import { warmUpIfCached } from './lib/asr/recognizer'

  let tab = $state<'today' | 'mushaf' | 'profile'>('today')
  let ready = $state(false)
  let onboarded = $state(false)

  async function init() {
    const s = await repo.getSettings()
    const forced = new URLSearchParams(location.search).get('lang')
    setLang(forced === 'ar' || forced === 'de' ? forced : s.lang)
    applyTheme(s.theme)
    onboarded = s.onboarded
    ready = true
    void warmUpIfCached().catch(() => false)
  }
  init()
</script>

{#if ready}
  {#if !onboarded}
    <Onboarding onfinish={() => { onboarded = true; tab = 'today' }} />
  {:else}
    <main>
      {#if tab === 'today'}
        <Today />
      {:else if tab === 'mushaf'}
        <Mushaf />
      {:else}
        <Profile />
      {/if}
    </main>
    <TabBar bind:tab />
  {/if}
{/if}

<style>
  main { max-width: 560px; margin: 0 auto; padding: 18px 18px 110px; }
</style>
