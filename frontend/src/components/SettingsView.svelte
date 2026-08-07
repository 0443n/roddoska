<script lang="ts">
  import { ExternalLink, LogOut } from '../lib/icons';
  import { back } from '../lib/router.svelte';
  import { logout } from '../lib/session.svelte';
  import BackButton from './BackButton.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
</script>

<div class="head">
  <BackButton onclick={back} />
  <h1>Settings</h1>
</div>

<div class="scroller">
  <section>
    <h2 class="mono">Appearance</h2>
    <div class="row">
      <div class="what">
        <span class="label">Theme</span>
        <span class="hint">System follows whatever the device is set to.</span>
      </div>
      <ThemeToggle labels />
    </div>
  </section>

  <section>
    <h2 class="mono">Session</h2>
    <div class="row">
      <div class="what">
        <span class="label">Signed in</span>
        <span class="hint">Signing out clears this device's cookie only.</span>
      </div>
      <button class="btn" onclick={logout}>
        <LogOut size={15} />
        <span>Sign out</span>
      </button>
    </div>
  </section>

  <section>
    <h2 class="mono">About</h2>
    <div class="row">
      <div class="what">
        <span class="label">roddoska</span>
        <span class="hint">A minimal self-hosted kanban board.</span>
      </div>
      <a class="btn" href="https://github.com/milanjrodd/roddoska" target="_blank" rel="noreferrer">
        <span>Source</span>
        <ExternalLink size={15} />
      </a>
    </div>
  </section>
</div>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 0 auto;
    margin-bottom: 14px;
  }

  h1 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }

  section {
    margin-bottom: 18px;
  }

  h2 {
    margin-bottom: 8px;
    color: var(--ink-faint);
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    padding: 13px 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .what {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .label {
    font-weight: 500;
  }

  .hint {
    color: var(--ink-faint);
    font-size: 13px;
  }

  a.btn {
    text-decoration: none;
  }
</style>
