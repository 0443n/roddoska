<script lang="ts">
  import { navigate } from '../lib/router.svelte';
  import { logout } from '../lib/session.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
</script>

<header>
  <div class="inner">
    <button class="brand mono" onclick={() => navigate('/')}>roddoska</button>
    <div class="tools">
      <ThemeToggle />
      <button class="btn btn-ghost" onclick={logout}>Sign out</button>
    </div>
  </div>
</header>

<style>
  header {
    position: sticky;
    top: 0;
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
    padding: 9px 16px;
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

  .tools {
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
