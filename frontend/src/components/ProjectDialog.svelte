<script lang="ts">
  import { untrack } from 'svelte';

  import type { Project } from '../lib/api';
  import { createProject, editProject } from '../lib/board.svelte';
  import { navigate } from '../lib/router.svelte';

  /** `null` opens the dialog on a project that does not exist yet. */
  let { project, onclose }: { project: Project | null; onclose: () => void } = $props();

  let node = $state<HTMLDialogElement | null>(null);
  let name = $state(untrack(() => project?.name ?? ''));
  let description = $state(untrack(() => project?.description ?? ''));
  let busy = $state(false);

  const drafting = $derived(project === null);

  $effect(() => {
    node?.showModal();
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value || busy) return;

    busy = true;
    if (project) {
      await editProject(project.id, { name: value, description: description.trim() });
      busy = false;
      onclose();
      return;
    }

    const created = await createProject(value, description.trim());
    busy = false;
    if (created) {
      onclose();
      navigate(`/p/${created.id}`);
    }
  }
</script>

<dialog bind:this={node} onclose={onclose} onclick={(event) => event.target === node && onclose()}>
  <form onsubmit={submit}>
    <h2>{drafting ? 'New project' : 'Project'}</h2>

    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="field"
      bind:value={name}
      placeholder="Name"
      maxlength="120"
      aria-label="Project name"
      autofocus={drafting}
    />

    <textarea
      class="field"
      bind:value={description}
      rows="3"
      maxlength="2000"
      placeholder="What is this board for? (optional)"
      aria-label="Project description"
    ></textarea>

    <footer>
      <button type="button" class="btn btn-ghost" onclick={onclose}>Cancel</button>
      <button class="btn btn-primary" disabled={busy || !name.trim()}>
        {drafting ? 'Create' : 'Save'}
      </button>
    </footer>
  </form>
</dialog>

<style>
  dialog {
    width: min(440px, 100vw - 24px);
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

  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px;
  }

  h2 {
    margin-bottom: 2px;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 4px;
  }

  @media (max-width: 560px) {
    /* See TaskDialog: the UA cap on dialog width has to go too, or the sheet
       floats in from the edges. */
    dialog {
      margin: auto auto 0;
      width: 100vw;
      max-width: 100vw;
      border-radius: 12px 12px 0 0;
      border-bottom: none;
    }

    form {
      max-height: 92dvh;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-bottom: calc(16px + env(safe-area-inset-bottom));
    }
  }
</style>
