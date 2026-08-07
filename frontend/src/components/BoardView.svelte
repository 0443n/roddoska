<script lang="ts">
  import type { Status, Task } from '../lib/api';
  import { STATUSES, STATUS_NAMES } from '../lib/api';
  import { board, renameProject, tasksIn } from '../lib/board.svelte';
  import { drag } from '../lib/dnd.svelte';
  import { navigate } from '../lib/router.svelte';
  import Card from './Card.svelte';
  import Column from './Column.svelte';
  import TaskDialog from './TaskDialog.svelte';

  const narrow = matchMedia('(max-width: 899px)');
  const EDGE = 44;
  const SWITCH_MS = 450;

  let active = $state<Status>('backlog');
  let opened = $state<Task | null>(null);
  let renaming = $state(false);
  let draftName = $state('');
  let lastSwitch = 0;

  const dragged = $derived(
    drag.active ? (board.tasks.find((t) => t.id === drag.taskId) ?? null) : null,
  );

  // Re-read from the store so the dialog reflects optimistic edits.
  const openTask = $derived.by(() => {
    const current = opened;
    if (!current) return null;
    return board.tasks.find((t) => t.id === current.id) ?? null;
  });

  // One column at a time on phones: dragging to the screen edge pages across.
  $effect(() => {
    if (!drag.active || !narrow.matches) return;
    const x = drag.x;
    const now = Date.now();
    if (now - lastSwitch < SWITCH_MS) return;

    const index = STATUSES.indexOf(active);
    if (x < EDGE && index > 0) {
      lastSwitch = now;
      active = STATUSES[index - 1];
    } else if (x > innerWidth - EDGE && index < STATUSES.length - 1) {
      lastSwitch = now;
      active = STATUSES[index + 1];
    }
  });

  function startRename() {
    if (!board.project) return;
    draftName = board.project.name;
    renaming = true;
  }

  function commitRename() {
    const name = draftName.trim();
    renaming = false;
    if (board.project && name && name !== board.project.name) {
      renameProject(board.project.id, name);
    }
  }
</script>

<div class="head">
  <button class="back mono" onclick={() => navigate('/')} aria-label="Back to projects">
    &larr; Projects
  </button>

  {#if renaming}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="field name-input"
      bind:value={draftName}
      autofocus
      onblur={commitRename}
      onkeydown={(event) => {
        if (event.key === 'Enter') commitRename();
        if (event.key === 'Escape') renaming = false;
      }}
    />
  {:else}
    <h1><button class="name" onclick={startRename}>{board.project?.name ?? '...'}</button></h1>
  {/if}
</div>

<nav class="tabs" aria-label="Board columns">
  {#each STATUSES as status (status)}
    <button
      class="tab mono"
      class:on={active === status}
      style="--hue: var(--hue-{status})"
      aria-pressed={active === status}
      onclick={() => (active = status)}
    >
      {STATUS_NAMES[status]}
      <span class="n">{tasksIn(status).length}</span>
    </button>
  {/each}
</nav>

<div class="board" data-board>
  {#each STATUSES as status (status)}
    <div class="col" class:active={active === status}>
      <Column {status} tasks={tasksIn(status)} onopen={(task) => (opened = task)} />
    </div>
  {/each}
</div>

{#if dragged}
  <div
    class="ghost-layer"
    style:left="{drag.x - drag.grabX}px"
    style:top="{drag.y - drag.grabY}px"
    style:width="{drag.width}px"
  >
    <Card task={dragged} ghost />
  </div>
{/if}

{#if openTask}
  <TaskDialog task={openTask} onclose={() => (opened = null)} />
{/if}

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }

  .back {
    padding: 4px 0;
    border: none;
    background: none;
    color: var(--ink-faint);
    cursor: pointer;
    transition: color 120ms ease;
  }

  .back:hover {
    color: var(--accent);
  }

  h1 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
    min-width: 0;
  }

  .name {
    padding: 2px 4px;
    margin-left: -4px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: none;
    font: inherit;
    color: inherit;
    cursor: text;
    text-align: left;
    overflow-wrap: anywhere;
  }

  .name:hover {
    border-color: var(--line);
    background: var(--surface);
  }

  .name-input {
    max-width: 320px;
    font-size: 18px;
    font-weight: 600;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    margin-bottom: 12px;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: 34px;
    padding: 0 4px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
    transition:
      background 120ms ease,
      color 120ms ease;
  }

  .tab .n {
    font-variant-numeric: tabular-nums;
    opacity: 0.75;
  }

  .tab:hover {
    color: var(--ink-muted);
  }

  .tab.on {
    background: var(--raised);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--hue);
  }

  .board {
    display: grid;
    gap: 10px;
  }

  .col {
    display: none;
    min-width: 0;
  }

  .col.active {
    display: block;
  }

  .ghost-layer {
    position: fixed;
    z-index: 60;
    pointer-events: none;
  }

  @media (min-width: 900px) {
    .tabs {
      display: none;
    }

    .board {
      grid-template-columns: repeat(4, minmax(200px, 1fr));
      align-items: start;
    }

    .col,
    .col.active {
      display: block;
    }
  }
</style>
