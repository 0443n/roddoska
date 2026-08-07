<script lang="ts">
  import type { Task } from '../lib/api';
  import { moveTask } from '../lib/board.svelte';
  import { drag, draggable, droppedJustNow } from '../lib/dnd.svelte';

  let {
    task,
    onopen,
    ghost = false,
  }: { task: Task; onopen?: (task: Task) => void; ghost?: boolean } = $props();

  const lifted = $derived(!ghost && drag.active && drag.taskId === task.id);

  function open() {
    if (droppedJustNow()) return;
    onopen?.(task);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  }
</script>

{#if ghost}
  <article class="card ghost">
    {#if task.label}<span class="chip chip-{task.label}">{task.label}</span>{/if}
    <h3>{task.title}</h3>
    {#if task.description}<p>{task.description}</p>{/if}
  </article>
{:else}
  <div
    class="card"
    class:lifted
    data-card={task.id}
    role="button"
    tabindex="0"
    onclick={open}
    onkeydown={onKeyDown}
    use:draggable={{
      id: task.id,
      status: task.status,
      onDrop: (status, index) => moveTask(task.id, status, index),
    }}
  >
    {#if task.label}<span class="chip chip-{task.label}">{task.label}</span>{/if}
    <h3>{task.title}</h3>
    {#if task.description}<p>{task.description}</p>{/if}
  </div>
{/if}

<style>
  .card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    flex: 0 0 auto;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--raised);
    box-shadow: var(--shadow-card);
    cursor: grab;
    text-align: left;
    touch-action: manipulation;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    transition:
      border-color 120ms ease,
      transform 120ms ease;
  }

  .card:active {
    cursor: grabbing;
  }

  @media (hover: hover) {
    .card:hover {
      border-color: var(--line-strong);
    }
  }

  /* Hidden rather than unmounted: removing this node from the DOM would
     destroy the drag action attached to it. */
  .lifted {
    display: none;
  }

  .ghost {
    cursor: grabbing;
    box-shadow: var(--shadow-lift);
    border-color: var(--accent);
    transform: rotate(-1.2deg) scale(1.02);
  }

  h3 {
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    letter-spacing: -0.005em;
    overflow-wrap: anywhere;
  }

  p {
    color: var(--ink-muted);
    font-size: 12.5px;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
</style>
