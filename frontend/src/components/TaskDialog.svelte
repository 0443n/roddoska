<script lang="ts">
  import { untrack } from 'svelte';

  import type { Label, Status, Task } from '../lib/api';
  import { LABELS, STATUSES, STATUS_NAMES } from '../lib/api';
  import { editTask, moveTask, removeTask } from '../lib/board.svelte';

  let { task, onclose }: { task: Task; onclose: () => void } = $props();

  /** Larger than any column, so the server clamps it to "last". */
  const END = 1_000_000_000;

  let node = $state<HTMLDialogElement | null>(null);
  // Deliberate snapshot: the textareas own their text until it is flushed back.
  let title = $state(untrack(() => task.title));
  let description = $state(untrack(() => task.description));

  $effect(() => {
    node?.showModal();
  });

  async function flush() {
    const nextTitle = title.trim();
    const nextDescription = description.trim();
    if (!nextTitle) {
      title = task.title;
      return;
    }
    if (nextTitle === task.title && nextDescription === task.description) return;
    await editTask(task.id, { title: nextTitle, description: nextDescription });
  }

  async function close() {
    await flush();
    onclose();
  }

  function toggleLabel(label: Label) {
    editTask(task.id, { label: task.label === label ? null : label });
  }

  function setStatus(status: Status) {
    if (status !== task.status) moveTask(task.id, status, END);
  }

  async function destroy() {
    if (!confirm(`Delete "${task.title}"?`)) return;
    await removeTask(task.id);
    onclose();
  }
</script>

<dialog
  bind:this={node}
  onclose={onclose}
  onclick={(event) => {
    if (event.target === node) close();
  }}
>
  <div class="body">
    <textarea class="field title" bind:value={title} rows="2" placeholder="Title"></textarea>

    <textarea
      class="field"
      bind:value={description}
      rows="6"
      placeholder="Description (optional)"
    ></textarea>

    <div class="row">
      <span class="mono legend">Label</span>
      <div class="options">
        {#each LABELS as label (label)}
          <button
            class="chip chip-{label}"
            class:off={task.label !== label}
            aria-pressed={task.label === label}
            onclick={() => toggleLabel(label)}
          >
            {label}
          </button>
        {/each}
      </div>
    </div>

    <div class="row">
      <span class="mono legend">Column</span>
      <div class="options">
        {#each STATUSES as status (status)}
          <button
            class="pill mono"
            class:on={task.status === status}
            style="--hue: var(--hue-{status})"
            aria-pressed={task.status === status}
            onclick={() => setStatus(status)}
          >
            {STATUS_NAMES[status]}
          </button>
        {/each}
      </div>
    </div>

    <footer>
      <button class="btn btn-ghost btn-danger" onclick={destroy}>Delete</button>
      <button class="btn btn-primary" onclick={close}>Done</button>
    </footer>
  </div>
</dialog>

<style>
  dialog {
    width: min(560px, 100vw - 24px);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow-panel);
  }

  dialog::backdrop {
    background: rgb(12 11 10 / 45%);
    backdrop-filter: blur(2px);
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }

  .title {
    font-size: 17px;
    font-weight: 500;
    line-height: 1.3;
  }

  .row {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .legend {
    color: var(--ink-faint);
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    min-height: 30px;
    padding: 0 10px;
    border: 1px solid transparent;
    cursor: pointer;
  }

  .chip.off {
    background: transparent;
    border-color: var(--line);
    color: var(--ink-faint);
  }

  .chip.off:hover {
    border-color: var(--line-strong);
    color: var(--ink-muted);
  }

  .pill {
    min-height: 32px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--raised);
    color: var(--ink-muted);
    cursor: pointer;
    transition:
      border-color 120ms ease,
      color 120ms ease;
  }

  .pill:hover {
    border-color: var(--line-strong);
    color: var(--ink);
  }

  .pill.on {
    border-color: var(--hue);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--hue);
  }

  footer {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding-top: 2px;
  }

  @media (max-width: 560px) {
    dialog {
      margin: auto auto 0;
      width: 100vw;
      border-radius: 12px 12px 0 0;
      border-bottom: none;
    }

    .body {
      padding-bottom: calc(16px + env(safe-area-inset-bottom));
    }
  }
</style>
