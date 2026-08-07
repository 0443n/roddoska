<script lang="ts">
  import type { Component } from 'svelte';

  import { Monitor, Moon, Sun } from '../lib/icons';
  import type { ThemeChoice } from '../lib/theme.svelte';
  import { setTheme, theme } from '../lib/theme.svelte';

  /** The settings page has room to name the options; the login card does not. */
  let { labels = false }: { labels?: boolean } = $props();

  const choices: { id: ThemeChoice; name: string; label: string; icon: Component }[] = [
    { id: 'system', name: 'System', label: 'System theme', icon: Monitor },
    { id: 'light', name: 'Light', label: 'Light theme', icon: Sun },
    { id: 'dark', name: 'Dark', label: 'Dark theme', icon: Moon },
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
      <choice.icon size={15} />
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
</style>
