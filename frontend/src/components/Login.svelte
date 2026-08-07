<script lang="ts">
  import { login, session } from '../lib/session.svelte';
  import ThemeToggle from './ThemeToggle.svelte';

  let password = $state('');

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (password && !session.busy) login(password);
  }
</script>

<main>
  <form onsubmit={submit}>
    <div class="brand mono">roddoska</div>
    <p class="lede">A board behind one password.</p>

    <input
      class="field"
      type="password"
      bind:value={password}
      placeholder="Password"
      autocomplete="current-password"
      aria-label="Password"
    />

    {#if session.error}
      <p class="error mono" role="alert">{session.error}</p>
    {/if}

    <button class="btn btn-primary wide" disabled={session.busy || !password}>
      {session.busy ? 'Checking...' : 'Enter'}
    </button>
  </form>

  <div class="theme"><ThemeToggle /></div>
</main>

<style>
  main {
    display: grid;
    place-items: center;
    gap: 18px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 24px;
    position: relative;
    z-index: 1;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(340px, 100%);
    padding: 22px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }

  .brand {
    font-size: 13px;
    letter-spacing: 0.18em;
    color: var(--ink);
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

  .lede {
    margin-bottom: 6px;
    color: var(--ink-faint);
    font-size: 13.5px;
  }

  .error {
    color: var(--danger);
    letter-spacing: 0.04em;
  }

  .wide {
    width: 100%;
    min-height: 40px;
  }

  .theme {
    position: absolute;
    bottom: calc(20px + env(safe-area-inset-bottom));
  }
</style>
