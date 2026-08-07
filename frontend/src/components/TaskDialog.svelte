<script lang="ts">
  import { untrack } from 'svelte';

  import type { Label, Status, Task } from '../lib/api';
  import { LABELS, STATUSES, STATUS_NAMES } from '../lib/api';
  import { addTask, editTask, moveTask, removeTask } from '../lib/board.svelte';
  import { copyText, taskToText } from '../lib/clipboard';
  import { Check, Copy, Trash2 } from '../lib/icons';

  /** `null` opens the dialog on a card that does not exist yet. */
  let { task, onclose }: { task: Task | null; onclose: () => void } = $props();

  /** Larger than any column, so the server clamps it to "last". */
  const END = 1_000_000_000;

  let node = $state<HTMLDialogElement | null>(null);
  // Deliberate snapshot: the textareas own their text until it is flushed back.
  let title = $state(untrack(() => task?.title ?? ''));
  let description = $state(untrack(() => task?.description ?? ''));
  // Only consulted while drafting; an existing card is the source of its own.
  let draftLabel = $state<Label | null>('bug');
  let draftStatus = $state<Status>('backlog');
  let busy = $state(false);
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const drafting = $derived(task === null);
  const label = $derived(task ? task.label : draftLabel);
  const status = $derived(task ? task.status : draftStatus);

  $effect(() => {
    node?.showModal();
  });

  $effect(() => () => clearTimeout(copyTimer));

  async function flush() {
    const nextTitle = title.trim();
    const nextDescription = description.trim();
    if (!task) return;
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

  async function create() {
    const value = title.trim();
    if (!value || busy) return;
    busy = true;
    const created = await addTask({
      title: value,
      description: description.trim(),
      label: draftLabel,
      status: draftStatus,
    });
    busy = false;
    if (created) onclose();
  }

  function toggleLabel(next: Label) {
    const value = label === next ? null : next;
    if (task) editTask(task.id, { label: value });
    else draftLabel = value;
  }

  function setStatus(next: Status) {
    if (!task) {
      draftStatus = next;
      return;
    }
    if (next !== task.status) moveTask(task.id, next, END);
  }

  async function copy() {
    if (!task) return;
    // The typed-but-unsaved text is what the user is looking at, so copy that.
    const ok = await copyText(
      taskToText({ ...task, title: title.trim() || task.title, description: description.trim() }),
    );
    if (!ok) return;
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 1600);
  }

  async function destroy() {
    if (!task || !confirm(`Delete "${task.title}"?`)) return;
    await removeTask(task.id);
    onclose();
  }
</script>

<dialog
  bind:this={node}
  onclose={onclose}
  onclick={(event) => {
    if (event.target !== node) return;
    if (drafting) onclose();
    else close();
  }}
>
  <div class="body">
    <!-- svelte-ignore a11y_autofocus -->
    <textarea
      class="field title"
      bind:value={title}
      rows="2"
      placeholder="Title"
      autofocus={drafting}
    ></textarea>

    <textarea
      class="field"
      bind:value={description}
      rows="6"
      placeholder="Description (optional)"
    ></textarea>

    <div class="row">
      <span class="mono legend">Label</span>
      <div class="options">
        {#each LABELS as option (option)}
          <button
            class="chip chip-{option}"
            class:off={label !== option}
            aria-pressed={label === option}
            onclick={() => toggleLabel(option)}
          >
            {option}
          </button>
        {/each}
      </div>
    </div>

    <div class="row">
      <span class="mono legend">Column</span>
      <div class="options">
        {#each STATUSES as option (option)}
          <button
            class="pill mono"
            class:on={status === option}
            style="--hue: var(--hue-{option})"
            aria-pressed={status === option}
            onclick={() => setStatus(option)}
          >
            {STATUS_NAMES[option]}
          </button>
        {/each}
      </div>
    </div>

    <footer>
      {#if drafting}
        <button class="btn btn-ghost" onclick={onclose}>Cancel</button>
        <div class="spacer"></div>
        <button class="btn btn-primary" disabled={busy || !title.trim()} onclick={create}>
          Create
        </button>
      {:else}
        <button class="btn btn-ghost btn-danger" onclick={destroy}>
          <Trash2 size={15} />
          <span>Delete</span>
        </button>
        <div class="spacer"></div>
        <button class="btn" onclick={copy} title="Copy as text">
          {#if copied}<Check size={15} />{:else}<Copy size={15} />{/if}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <button class="btn btn-primary" onclick={close}>Done</button>
      {/if}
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

  .pill.on {
    border-color: var(--hue);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--hue);
  }

  @media (hover: hover) {
    .chip.off:hover {
      border-color: var(--line-strong);
      color: var(--ink-muted);
    }

    .pill:hover {
      border-color: var(--line-strong);
      color: var(--ink);
    }
  }

  footer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-top: 2px;
  }

  .spacer {
    flex: 1;
  }

  @media (max-width: 560px) {
    /* A sheet on the bottom edge. `max-width` has to be overridden too: the UA
       stylesheet caps a dialog at calc(100% - 36px), which would leave the
       sheet floating 18px in from each side with its bottom corners cut off. */
    dialog {
      margin: auto auto 0;
      width: 100vw;
      max-width: 100vw;
      border-radius: 12px 12px 0 0;
      border-bottom: none;
    }

    /* A sheet taller than the phone scrolls rather than losing its footer. */
    .body {
      max-height: 92dvh;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-bottom: calc(16px + env(safe-area-inset-bottom));
    }
  }
</style>
