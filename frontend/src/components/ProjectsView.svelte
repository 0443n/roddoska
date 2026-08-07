<script lang="ts">
  import type { ProjectSummary } from '../lib/api';
  import { STATUSES, STATUS_NAMES } from '../lib/api';
  import { board, deleteProject } from '../lib/board.svelte';
  import { navigate } from '../lib/router.svelte';
  import ProjectDialog from './ProjectDialog.svelte';

  let query = $state('');
  let creating = $state(false);

  const needle = $derived(query.trim().toLowerCase());

  const matches = $derived(
    needle === ''
      ? board.projects
      : board.projects.filter(
          (project) =>
            project.name.toLowerCase().includes(needle) ||
            project.description.toLowerCase().includes(needle),
        ),
  );

  function remove(project: ProjectSummary) {
    if (confirm(`Delete "${project.name}" and all of its cards?`)) deleteProject(project.id);
  }
</script>

<div class="head">
  <h1>Projects</h1>
  <span class="mono tally">{board.projects.length}</span>
  <button class="icon-btn create" aria-label="New project" title="New project" onclick={() => (creating = true)}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  </button>
</div>

<div class="search">
  <svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4L13.6 13.6" />
  </svg>
  <input
    class="field"
    type="search"
    bind:value={query}
    placeholder="Search projects"
    aria-label="Search projects"
  />
  {#if query}
    <button class="clear" aria-label="Clear search" onclick={() => (query = '')}>&times;</button>
  {/if}
</div>

<div class="scroller">
  {#if board.projects.length === 0 && !board.loading}
    <p class="blank">Nothing here yet. Use + to start a project.</p>
  {:else if matches.length === 0}
    <p class="blank">No project matches "{query.trim()}".</p>
  {/if}

  <ul>
    {#each matches as project (project.id)}
      <li>
        <a href="/p/{project.id}" onclick={(e) => { e.preventDefault(); navigate(`/p/${project.id}`); }}>
          <span class="what">
            <span class="title">{project.name}</span>
            {#if project.description}<span class="note">{project.description}</span>{/if}
          </span>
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
          onclick={() => remove(project)}
        >
          &times;
        </button>
      </li>
    {/each}
  </ul>
</div>

{#if creating}
  <ProjectDialog project={null} onclose={() => (creating = false)} />
{/if}

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 0 0 auto;
    margin-bottom: 12px;
  }

  h1 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }

  .tally {
    color: var(--ink-faint);
    font-variant-numeric: tabular-nums;
  }

  .create {
    margin-left: auto;
    margin-right: -6px;
    color: var(--accent);
  }

  .create svg {
    stroke-width: 1.8;
  }

  .search {
    position: relative;
    flex: 0 0 auto;
    margin-bottom: 14px;
  }

  .search .field {
    padding-left: 34px;
    padding-right: 34px;
  }

  /* Safari draws its own, which does not match anything else here. */
  .search input::-webkit-search-decoration,
  .search input::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }

  .glass {
    position: absolute;
    left: 11px;
    top: 50%;
    width: 15px;
    height: 15px;
    transform: translateY(-50%);
    fill: none;
    stroke: var(--ink-faint);
    stroke-width: 1.5;
    stroke-linecap: round;
    pointer-events: none;
  }

  .clear {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 4px;
    background: none;
    color: var(--ink-faint);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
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
    padding: 0 0 8px;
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

  .what {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .title {
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  .note {
    color: var(--ink-faint);
    font-size: 13px;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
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

  @media (hover: hover) {
    li:hover {
      border-color: var(--line-strong);
    }

    .clear:hover {
      color: var(--ink);
    }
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
