<script lang="ts">
  import { Settings } from '../lib/icons';
  import { isSettings, navigate, route } from '../lib/router.svelte';

  const here = $derived(isSettings(route.path));
</script>

<header>
  <div class="inner">
    <button class="brand mono" onclick={() => navigate('/')}>roddoska</button>
    <button
      class="icon-btn"
      class:on={here}
      aria-label="Settings"
      aria-current={here ? 'page' : undefined}
      onclick={() => navigate('/settings')}
    >
      <Settings />
    </button>
  </div>
</header>

<style>
  header {
    flex: 0 0 auto;
    position: relative;
    z-index: 40;
    border-bottom: 1px solid var(--line);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(8px);
    padding-top: env(safe-area-inset-top);
  }

  .inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    max-width: 1180px;
    margin: 0 auto;
    padding: 7px 12px 7px 16px;
  }

  .brand {
    padding: 4px 0;
    border: none;
    background: none;
    color: var(--ink);
    cursor: pointer;
    font-size: 13px;
    letter-spacing: 0.16em;
  }

  .brand::before {
    content: '';
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 8px;
    border-radius: 2px;
    background: var(--accent);
    vertical-align: 1px;
  }
</style>
