import type {
  Label,
  NewTask,
  Project,
  ProjectPatch,
  ProjectSummary,
  Status,
  Task,
  TaskPatch,
} from './api';
import { api } from './api';
import { handleAuthError } from './session.svelte';

/** Matches the backend's sparse ordering step. */
const STEP = 1024;

export const board = $state({
  projects: [] as ProjectSummary[],
  project: null as Project | null,
  tasks: [] as Task[],
  loading: false,
  error: '',
});

/** Which cards the board is currently showing. `null` means every label. */
export const filter = $state({ label: null as Label | null });

const byPosition = (a: Task, b: Task) =>
  a.position - b.position || a.created_at.localeCompare(b.created_at);

export function tasksIn(status: Status): Task[] {
  return board.tasks.filter((task) => task.status === status).sort(byPosition);
}

/** What the column actually renders, once the label filter has had its say. */
export function visibleIn(status: Status): Task[] {
  const label = filter.label;
  const tasks = tasksIn(status);
  return label === null ? tasks : tasks.filter((task) => task.label === label);
}

export function setLabelFilter(label: Label | null) {
  filter.label = filter.label === label ? null : label;
}

function fail(error: unknown) {
  if (handleAuthError(error)) return;
  board.error = error instanceof Error ? error.message : 'Something went wrong.';
}

export function dismissError() {
  board.error = '';
}

// --------------------------------------------------------------- projects

export async function loadProjects() {
  board.loading = true;
  try {
    board.projects = await api.listProjects();
  } catch (error) {
    fail(error);
  } finally {
    board.loading = false;
  }
}

export async function createProject(
  name: string,
  description: string,
): Promise<ProjectSummary | null> {
  try {
    const project = await api.createProject(name, description);
    board.projects = [...board.projects, project];
    return project;
  } catch (error) {
    fail(error);
    return null;
  }
}

export async function editProject(id: string, patch: ProjectPatch) {
  try {
    const updated = await api.patchProject(id, patch);
    if (board.project?.id === id) {
      board.project.name = updated.name;
      board.project.description = updated.description;
    }
    const existing = board.projects.find((p) => p.id === id);
    if (existing) {
      existing.name = updated.name;
      existing.description = updated.description;
    }
  } catch (error) {
    fail(error);
  }
}

export async function deleteProject(id: string) {
  try {
    await api.deleteProject(id);
    board.projects = board.projects.filter((p) => p.id !== id);
  } catch (error) {
    fail(error);
  }
}

// ------------------------------------------------------------------ board

let boardGen = 0;

export async function openBoard(id: string, quiet = false) {
  const gen = ++boardGen;
  if (!quiet) {
    board.loading = true;
    board.tasks = [];
    board.project = null;
    filter.label = null;
  }
  try {
    const data = await api.board(id);
    if (gen !== boardGen) return;
    board.project = data.project;
    board.tasks = data.tasks;
  } catch (error) {
    if (gen !== boardGen) return;
    fail(error);
  } finally {
    if (gen === boardGen) {
      board.loading = false;
    }
  }
}

export async function addTask(input: NewTask): Promise<Task | null> {
  const projectId = board.project?.id;
  if (!projectId) return null;
  try {
    const task = await api.createTask(projectId, input);
    board.tasks = [...board.tasks, task];
    return task;
  } catch (error) {
    fail(error);
    return null;
  }
}

export async function editTask(id: string, patch: TaskPatch) {
  const task = board.tasks.find((t) => t.id === id);
  if (!task) return;

  const snapshot = { title: task.title, description: task.description, label: task.label };
  if (patch.title !== undefined) task.title = patch.title;
  if (patch.description !== undefined) task.description = patch.description;
  if (patch.label !== undefined) task.label = patch.label as Label | null;

  try {
    Object.assign(task, await api.patchTask(id, patch));
  } catch (error) {
    Object.assign(task, snapshot);
    fail(error);
  }
}

export async function removeTask(id: string) {
  const snapshot = board.tasks;
  board.tasks = board.tasks.filter((t) => t.id !== id);
  try {
    await api.deleteTask(id);
  } catch (error) {
    board.tasks = snapshot;
    fail(error);
  }
}

/**
 * Applies the move locally first, mirroring the server's midpoint arithmetic.
 * If the server had to renumber the column instead, its answer will not match
 * the guess and we quietly resync.
 *
 * `index` counts the slots the user can see, so with a label filter on it has
 * to be widened to an index over the whole column before it is sent.
 */
export async function moveTask(id: string, status: Status, index: number) {
  const task = board.tasks.find((t) => t.id === id);
  if (!task) return;

  const siblings = board.tasks.filter((t) => t.status === status && t.id !== id).sort(byPosition);

  const label = filter.label;
  let absolute = index;
  if (label !== null) {
    const shown = siblings.filter((t) => t.label === label);
    const anchor = shown[index];
    absolute = anchor ? siblings.indexOf(anchor) : siblings.length;
  }

  const previous = siblings[absolute - 1]?.position;
  const next = siblings[absolute]?.position;
  const guess =
    previous === undefined && next === undefined
      ? STEP
      : previous === undefined
        ? next! - STEP
        : next === undefined
          ? previous + STEP
          : (previous + next) / 2;

  const snapshot = { status: task.status, position: task.position };
  task.status = status;
  task.position = guess;

  try {
    const updated = await api.moveTask(id, status, absolute);
    Object.assign(task, updated);
    if (Math.abs(updated.position - guess) > 0.5 && board.project) {
      const projectId = board.project.id;
      const data = await api.board(projectId);
      if (board.project?.id === projectId) {
        const freshMap = new Map(data.tasks.map((t) => [t.id, t]));
        const knownIds = new Set(board.tasks.map((t) => t.id));
        const merged = board.tasks.map((local) => {
          const remote = freshMap.get(local.id);
          return remote ? { ...local, position: remote.position, status: remote.status } : local;
        });
        for (const remote of data.tasks) {
          if (!knownIds.has(remote.id)) {
            merged.push(remote);
          }
        }
        board.tasks = merged;
      }
    }
  } catch (error) {
    Object.assign(task, snapshot);
    fail(error);
  }
}
