<script lang="ts">
  let { onclick, label = 'Back' }: { onclick: () => void; label?: string } = $props();
</script>

<button class="icon-btn back" aria-label={label} title={label} {onclick}>
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M12.5 4.5L7 10l5.5 5.5" />
  </svg>
</button>

<style>
  .back {
    margin-left: -6px;
    color: var(--ink-faint);
  }

  .back svg {
    stroke-width: 1.8;
  }
</style>
