<script lang="ts">
  import type { ThemeChoice } from '../lib/theme.svelte';
  import { setTheme, theme } from '../lib/theme.svelte';

  /** The settings page has room to name the options; the login card does not. */
  let { labels = false }: { labels?: boolean } = $props();

  const choices: { id: ThemeChoice; name: string; label: string }[] = [
    { id: 'system', name: 'System', label: 'System theme' },
    { id: 'light', name: 'Light', label: 'Light theme' },
    { id: 'dark', name: 'Dark', label: 'Dark theme' },
  ];
</script>

<div class="toggle" class:labelled={labels} role="group" aria-label="Theme">
  {#each choices as choice (choice.id)}
    <button
      class:on={theme.choice === choice.id}
      title={choice.label}
      aria-label={choice.label}
      aria-pressed={theme.choice === choice.id}
      onclick={() => setTheme(choice.id)}
    >
      {#if choice.id === 'system'}
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="5.25" />
          <path d="M8 2.75a5.25 5.25 0 0 0 0 10.5z" class="fill" />
        </svg>
      {:else if choice.id === 'light'}
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="3.1" />
          <path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3.05 3.05l1.13 1.13M11.82 11.82l1.13 1.13M12.95 3.05l-1.13 1.13M4.18 11.82l-1.13 1.13" />
        </svg>
      {:else}
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z" />
        </svg>
      {/if}

      {#if labels}<span class="name">{choice.name}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .toggle {
    display: flex;
    gap: 2px;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  button {
    display: grid;
    place-items: center;
    width: 30px;
    height: 28px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
    transition:
      background 120ms ease,
      color 120ms ease;
  }

  .labelled button {
    grid-auto-flow: column;
    gap: 7px;
    width: auto;
    height: 32px;
    padding: 0 12px;
  }

  .name {
    font-size: 13.5px;
  }

  button.on {
    background: var(--raised);
    color: var(--accent);
  }

  @media (hover: hover) {
    button:hover {
      color: var(--ink-muted);
    }

    button.on:hover {
      color: var(--accent);
    }
  }

  svg {
    width: 15px;
    height: 15px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.4;
    stroke-linecap: round;
  }

  svg .fill {
    fill: currentColor;
    stroke: none;
  }
</style>
