<script lang="ts">
  import type { Status, Task } from '../lib/api';
  import { LABELS, STATUSES, STATUS_NAMES } from '../lib/api';
  import { board, filter, setLabelFilter, visibleIn } from '../lib/board.svelte';
  import { drag } from '../lib/dnd.svelte';
  import { Funnel, Plus, X } from '../lib/icons';
  import { navigate } from '../lib/router.svelte';
  import BackButton from './BackButton.svelte';
  import Card from './Card.svelte';
  import Column from './Column.svelte';
  import ProjectDialog from './ProjectDialog.svelte';
  import TaskDialog from './TaskDialog.svelte';

  const narrow = matchMedia('(max-width: 899px)');
  const EDGE = 44;
  const SWITCH_MS = 450;

  let active = $state<Status>('backlog');
  let opened = $state<Task | null>(null);
  let creating = $state(false);
  let editingProject = $state(false);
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
</script>

<div class="head">
  <!-- Always the list, never whatever happened to be on the stack. -->
  <BackButton onclick={() => navigate('/')} label="Back to projects" />

  <h1>
    <button class="name" onclick={() => (editingProject = true)}>
      {board.project?.name ?? '...'}
    </button>
  </h1>

  <button class="btn btn-primary create" onclick={() => (creating = true)}>
    <Plus size={16} strokeWidth={2} />
    <span>Create</span>
  </button>
</div>

<div class="filters" role="group" aria-label="Filter by label">
  <span class="legend" aria-hidden="true"><Funnel size={14} /></span>
  {#each LABELS as label (label)}
    <button
      class="chip chip-{label}"
      class:off={filter.label !== null && filter.label !== label}
      aria-pressed={filter.label === label}
      onclick={() => setLabelFilter(label)}
    >
      {label}
    </button>
  {/each}
  {#if filter.label}
    <button
      class="reset"
      aria-label="Clear the label filter"
      title="Clear the label filter"
      onclick={() => setLabelFilter(null)}
    >
      <X size={15} />
    </button>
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
      <span class="n">{visibleIn(status).length}</span>
    </button>
  {/each}
</nav>

<div class="board" data-board>
  {#each STATUSES as status (status)}
    <div class="col" class:active={active === status}>
      <Column {status} tasks={visibleIn(status)} onopen={(task) => (opened = task)} />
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

{#if creating}
  <TaskDialog task={null} onclose={() => (creating = false)} />
{/if}

{#if editingProject && board.project}
  <ProjectDialog project={board.project} onclose={() => (editingProject = false)} />
{/if}

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 0 auto;
    margin-bottom: 10px;
  }

  h1 {
    flex: 1;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
    min-width: 0;
  }

  .name {
    display: block;
    max-width: 100%;
    padding: 2px 6px;
    margin-left: -6px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .create {
    flex: 0 0 auto;
    gap: 5px;
    padding-left: 10px;
  }

  .filters {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    flex: 0 0 auto;
    margin-bottom: 12px;
  }

  .legend {
    display: grid;
    margin-right: 2px;
    color: var(--ink-faint);
  }

  .chip {
    min-height: 26px;
    padding: 0 9px;
    border: 1px solid transparent;
    cursor: pointer;
    transition:
      opacity 120ms ease,
      border-color 120ms ease;
  }

  .chip.off {
    background: transparent;
    border-color: var(--line);
    color: var(--ink-faint);
  }

  .reset {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 4px;
    background: none;
    color: var(--ink-faint);
    cursor: pointer;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    flex: 0 0 auto;
    margin-bottom: 10px;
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

  .tab.on {
    background: var(--raised);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--hue);
  }

  /* The one part of the page that owns the leftover height. Each column
     scrolls inside it, so the head above never leaves the screen. */
  .board {
    display: grid;
    gap: 10px;
    flex: 1;
    min-height: 0;
  }

  .col {
    display: none;
    min-width: 0;
    min-height: 0;
  }

  .col.active {
    display: block;
  }

  .ghost-layer {
    position: fixed;
    z-index: 60;
    pointer-events: none;
  }

  @media (hover: hover) {
    .name:hover {
      border-color: var(--line);
      background: var(--surface);
    }

    .chip.off:hover {
      border-color: var(--line-strong);
      color: var(--ink-muted);
    }

    .reset:hover {
      color: var(--accent);
    }

    .tab:hover {
      color: var(--ink-muted);
    }

    .tab.on:hover {
      color: var(--ink);
    }
  }

  @media (min-width: 900px) {
    .tabs {
      display: none;
    }

    .board {
      grid-template-columns: repeat(4, minmax(200px, 1fr));
      align-items: stretch;
    }

    .col,
    .col.active {
      display: block;
    }
  }
</style>
