<script lang="ts">
  import type { Meta } from '../lib/quran/types'
  import type { PageStatus } from '../lib/plan/pages'

  let { meta, status }: { meta: Meta; status: (page: number) => PageStatus } = $props()

  const columns = $derived(
    Array.from({ length: 30 }, (_, i) => {
      const j = i + 1
      const start = meta.juzStartPage[j]
      const end = j < 30 ? meta.juzStartPage[j + 1] - 1 : 604
      return { juz: j, pages: Array.from({ length: end - start + 1 }, (_, k) => start + k) }
    }),
  )
</script>

<div class="grid" role="img" aria-label="Mushaf">
  {#each columns as col (col.juz)}
    <div class="col" data-juz={col.juz}>
      {#each col.pages as p (p)}<span data-page={p} class={status(p)}></span>{/each}
    </div>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(30, 1fr); gap: 2px; }
  .col { display: flex; flex-direction: column; gap: 2px; }
  span { aspect-ratio: 1; border-radius: 1.5px; background: var(--lock); }
  .solid { background: var(--gold); }
  .inProgress { background: var(--teal); }
  .shaky { background: var(--shaky); }
</style>
