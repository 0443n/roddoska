<script lang="ts">
  import { onMount } from 'svelte';

  import BoardView from './components/BoardView.svelte';
  import Header from './components/Header.svelte';
  import Login from './components/Login.svelte';
  import ProjectsView from './components/ProjectsView.svelte';
  import { board, dismissError, loadProjects, openBoard } from './lib/board.svelte';
  import { projectIdOf, route } from './lib/router.svelte';
  import { refreshSession, session } from './lib/session.svelte';

  const projectId = $derived(projectIdOf(route.path));

  // Plain variable on purpose: a $state here would re-trigger the effect below.
  let loaded: string | null = null;

  onMount(refreshSession);

  $effect(() => {
    if (!session.ready || !session.authenticated) {
      loaded = null;
      return;
    }

    const id = projectId;
    const key = id ?? 'index';
    if (loaded === key) return;
    loaded = key;

    if (id) openBoard(id);
    else loadProjects();
  });
</script>

{#if !session.ready}
  <div class="boot"></div>
{:else if !session.authenticated}
  <Login />
{:else}
  <Header />
  <main>
    {#if projectId}
      <BoardView />
    {:else}
      <ProjectsView />
    {/if}
  </main>
{/if}

{#if board.error}
  <div class="toast" role="alert">
    <span>{board.error}</span>
    <button class="mono" onclick={dismissError}>Dismiss</button>
  </div>
{/if}

<style>
  .boot {
    min-height: 100dvh;
  }

  main {
    position: relative;
    z-index: 1;
    max-width: 1180px;
    margin: 0 auto;
    padding: 18px 16px calc(48px + env(safe-area-inset-bottom));
  }

  .toast {
    position: fixed;
    z-index: 70;
    left: 50%;
    bottom: calc(18px + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: calc(100vw - 24px);
    padding: 10px 12px;
    border: 1px solid var(--line-strong);
    border-left: 3px solid var(--danger);
    border-radius: var(--radius);
    background: var(--raised);
    box-shadow: var(--shadow-lift);
    font-size: 13.5px;
  }

  .toast button {
    border: none;
    background: none;
    color: var(--ink-faint);
    cursor: pointer;
  }

  .toast button:hover {
    color: var(--accent);
  }
</style>
