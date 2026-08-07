<script lang="ts">
  import type { Status } from '../lib/api';
  import { addTask } from '../lib/board.svelte';

  let { status }: { status: Status } = $props();

  let open = $state(false);
  let title = $state('');
  let input = $state<HTMLTextAreaElement | null>(null);

  async function submit() {
    const value = title.trim();
    if (!value) {
      open = false;
      return;
    }
    title = '';
    await addTask(value, status);
    input?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      title = '';
      open = false;
    }
  }

  function start() {
    open = true;
    queueMicrotask(() => input?.focus());
  }
</script>

{#if open}
  <div class="composer">
    <textarea
      bind:this={input}
      bind:value={title}
      class="field"
      rows="2"
      placeholder="Card title, Enter to add"
      onkeydown={onKeyDown}
      onblur={submit}
    ></textarea>
  </div>
{:else}
  <button class="add mono" onclick={start}>+ Add card</button>
{/if}

<style>
  .composer {
    padding: 2px;
  }

  .add {
    width: 100%;
    min-height: 36px;
    padding: 0 10px;
    border: 1px dashed var(--line-strong);
    border-radius: var(--radius);
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
    text-align: left;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background 120ms ease;
  }

  .add:hover {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--surface);
  }
</style>
