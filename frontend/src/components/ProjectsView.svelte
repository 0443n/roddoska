<script lang="ts">
  import { STATUSES, STATUS_NAMES } from '../lib/api';
  import { board, createProject, deleteProject } from '../lib/board.svelte';
  import { navigate } from '../lib/router.svelte';

  let name = $state('');
  let busy = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value || busy) return;

    busy = true;
    const project = await createProject(value);
    busy = false;
    if (project) {
      name = '';
      navigate(`/p/${project.id}`);
    }
  }

  function remove(id: string, projectName: string) {
    if (confirm(`Delete "${projectName}" and all of its cards?`)) deleteProject(id);
  }
</script>

<h1>Projects</h1>

<form onsubmit={submit}>
  <input class="field" bind:value={name} placeholder="New project" maxlength="120" />
  <button class="btn btn-primary" disabled={busy || !name.trim()}>Create</button>
</form>

{#if board.projects.length === 0 && !board.loading}
  <p class="blank">Nothing here yet. Name a project above to start.</p>
{/if}

<ul>
  {#each board.projects as project (project.id)}
    <li>
      <a href="/p/{project.id}" onclick={(e) => { e.preventDefault(); navigate(`/p/${project.id}`); }}>
        <span class="title">{project.name}</span>
        <span class="counts">
          {#each STATUSES as status (status)}
            <span class="stat" style="--hue: var(--hue-{status})">
              <span class="mono key">{STATUS_NAMES[status]}</span>
              <span class="mono value">{project.counts[status]}</span>
            </span>
          {/each}
        </span>
      </a>
      <button
        class="btn btn-ghost btn-danger remove"
        aria-label="Delete {project.name}"
        onclick={() => remove(project.id, project.name)}
      >
        &times;
      </button>
    </li>
  {/each}
</ul>

<style>
  h1 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
    margin-bottom: 14px;
  }

  form {
    display: flex;
    gap: 8px;
    margin-bottom: 18px;
  }

  form .btn {
    flex: 0 0 auto;
  }

  .blank {
    color: var(--ink-faint);
    padding: 8px 0 16px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: stretch;
    gap: 4px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    transition: border-color 120ms ease;
  }

  li:hover {
    border-color: var(--line-strong);
  }

  a {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    padding: 12px 4px 12px 14px;
    color: inherit;
    text-decoration: none;
  }

  .title {
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  .counts {
    display: flex;
    gap: 4px;
  }

  .stat {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 7px;
    border-radius: 3px;
    background: var(--bg);
    border-left: 2px solid var(--hue);
  }

  .key {
    color: var(--ink-faint);
  }

  .value {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .remove {
    align-self: center;
    margin-right: 8px;
    min-width: 32px;
    font-size: 18px;
    line-height: 1;
  }

  @media (max-width: 520px) {
    .key {
      display: none;
    }

    .stat {
      min-width: 30px;
      justify-content: center;
    }
  }
</style>
