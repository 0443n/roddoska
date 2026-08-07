<script lang="ts">
  import type { Status, Task } from '../lib/api';
  import { STATUS_NAMES } from '../lib/api';
  import { drag } from '../lib/dnd.svelte';
  import Card from './Card.svelte';

  let {
    status,
    tasks,
    onopen,
  }: { status: Status; tasks: Task[]; onopen: (task: Task) => void } = $props();

  const targeted = $derived(drag.active && drag.status === status);

  // The dragged card stays mounted - Card hides it with CSS. Unmounting it
  // would destroy the `draggable` action that is running the drag, killing the
  // gesture mid-flight. `slot` counts only the cards that are still visible,
  // which is the numbering the drop index refers to.
  const rows = $derived.by(() => {
    let slot = 0;
    return tasks.map((task) => {
      const lifted = drag.active && task.id === drag.taskId;
      const row = { task, slot, lifted };
      if (!lifted) slot += 1;
      return row;
    });
  });

  const slots = $derived(rows.filter((row) => !row.lifted).length);
</script>

<section class="column" class:targeted data-column={status} style="--hue: var(--hue-{status})">
  <header>
    <span class="mono name">{STATUS_NAMES[status]}</span>
    <span class="mono count">{tasks.length}</span>
  </header>

  <div class="cards" data-cards>
    {#each rows as row (row.task.id)}
      {#if targeted && !row.lifted && drag.index === row.slot}
        <div class="slot" style:height="{drag.height}px"></div>
      {/if}
      <Card task={row.task} {onopen} />
    {/each}

    {#if targeted && drag.index >= slots}
      <div class="slot" style:height="{drag.height}px"></div>
    {/if}

    {#if slots === 0 && !targeted}
      <p class="empty mono">No cards</p>
    {/if}
  </div>
</section>

<style>
  .column {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    height: 100%;
    padding: 10px 10px 4px;
    border: 1px solid var(--line);
    border-top: 2px solid var(--hue);
    border-radius: var(--radius);
    background: var(--surface);
    transition: border-color 140ms ease;
  }

  .targeted {
    border-color: var(--hue);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex: 0 0 auto;
    padding: 2px 2px 4px;
  }

  .name {
    color: var(--ink);
  }

  .count {
    color: var(--ink-faint);
    font-variant-numeric: tabular-nums;
  }

  /* The scrolling part. `contain` keeps a flick at the end of the list from
     rubber-banding the whole shell behind it. */
  .cards {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
    min-height: 0;
    padding-bottom: 6px;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
  }

  .slot {
    flex: 0 0 auto;
    border: 1px dashed var(--hue);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--hue) 8%, transparent);
  }

  .empty {
    padding: 10px 2px;
    color: var(--ink-faint);
    letter-spacing: 0.06em;
  }
</style>
