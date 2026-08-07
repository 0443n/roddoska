<script lang="ts">
  import { ArrowLeft } from '../lib/icons';

  let { onclick, label = 'Back' }: { onclick: () => void; label?: string } = $props();
</script>

<button class="icon-btn back" aria-label={label} title={label} {onclick}>
  <ArrowLeft />
</button>

<style>
  .back {
    margin-left: -6px;
    color: var(--ink-faint);
  }
</style>
