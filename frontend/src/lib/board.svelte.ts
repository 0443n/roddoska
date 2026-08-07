import type { Label, Project, Status, Task, TaskPatch } from './api';
import { api } from './api';
import { handleAuthError } from './session.svelte';

/** Matches the backend's sparse ordering step. */
const STEP = 1024;

export const board = $state({
  projects: [] as Project[],
  project: null as Project | null,
  tasks: [] as Task[],
  loading: false,
  error: '',
});

const byPosition = (a: Task, b: Task) =>
  a.position - b.position || a.created_at.localeCompare(b.created_at);

export function tasksIn(status: Status): Task[] {
  return board.tasks.filter((task) => task.status === status).sort(byPosition);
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

export async function createProject(name: string): Promise<Project | null> {
  try {
    const project = await api.createProject(name);
    board.projects = [...board.projects, project];
    return project;
  } catch (error) {
    fail(error);
    return null;
  }
}

export async function renameProject(id: string, name: string) {
  try {
    const updated = await api.renameProject(id, name);
    if (board.project?.id === id) board.project.name = updated.name;
    const existing = board.projects.find((p) => p.id === id);
    if (existing) existing.name = updated.name;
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

export async function openBoard(id: string, quiet = false) {
  if (!quiet) {
    board.loading = true;
    board.tasks = [];
    board.project = null;
  }
  try {
    const data = await api.board(id);
    board.project = data.project;
    board.tasks = data.tasks;
  } catch (error) {
    fail(error);
  } finally {
    board.loading = false;
  }
}

export async function addTask(title: string, status: Status) {
  const projectId = board.project?.id;
  if (!projectId) return;
  try {
    board.tasks = [...board.tasks, await api.createTask(projectId, { title, status })];
  } catch (error) {
    fail(error);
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
 */
export async function moveTask(id: string, status: Status, index: number) {
  const task = board.tasks.find((t) => t.id === id);
  if (!task) return;

  const siblings = board.tasks
    .filter((t) => t.status === status && t.id !== id)
    .sort(byPosition);

  const previous = siblings[index - 1]?.position;
  const next = siblings[index]?.position;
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
    const updated = await api.moveTask(id, status, index);
    Object.assign(task, updated);
    if (Math.abs(updated.position - guess) > 0.5 && board.project) {
      await openBoard(board.project.id, true);
    }
  } catch (error) {
    Object.assign(task, snapshot);
    fail(error);
  }
}
