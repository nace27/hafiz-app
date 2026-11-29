<script lang="ts">
  import type { Ayah } from '../lib/quran/types'
  import type { CheckResult } from '../lib/compare/compare'

  let { ayat, hidden = false, result = null, onword }: {
    ayat: Ayah[]
    hidden?: boolean
    result?: CheckResult | null
    onword?: (ayah: Ayah, pos: number) => void
  } = $props()

  // perWord indexiert die Wörter aller Ayat hintereinander
  const offsets = $derived(ayat.reduce<number[]>((acc, a, i) => (acc.push(i ? acc[i - 1] + ayat[i - 1].words.length : 0), acc), []))
  const showResult = $derived(!!result && !result.empty)
  const statusOf = (ai: number, wi: number) => (showResult ? result!.perWord[offsets[ai] + wi] : null)
  const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
</script>

<div class="ayah quran" class:hidden={hidden && !showResult} data-testid="ayah-text" dir="rtl" lang="ar">
  {#each ayat as a, ai (a.key)}
    {#each a.words as w, wi (w.pos)}
      {@const s = statusOf(ai, wi)}
      <button class="w {s ?? ''}" class:okw={s === 'ok'} type="button" onclick={() => onword?.(a, w.pos)}>{w.uth}</button>{' '}
    {/each}
    <span class="end">﴿{toArabicDigits(a.aya)}﴾</span>{' '}
  {/each}
</div>

<style>
  .ayah { font-size: clamp(26px, 7.5vw, 36px); line-height: 2.2; text-align: right; padding: 6px 2px; }
  .w { background: none; border: 0; padding: 0 2px; margin: 0; font: inherit; color: inherit; border-radius: 6px; }
  .hidden .w, .hidden .end { filter: blur(10px); user-select: none; }
  .okw { color: var(--teal); }
  .wrong { color: var(--shaky); background: color-mix(in srgb, var(--shaky) 15%, transparent); text-decoration: underline wavy; text-underline-offset: 8px; }
  .missing { color: var(--gold); text-decoration: line-through; opacity: 0.85; }
  .end { color: var(--gold); font-size: 0.8em; }
</style>
