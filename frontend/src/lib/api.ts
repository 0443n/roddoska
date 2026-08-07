export type Status = 'backlog' | 'todo' | 'doing' | 'done';
export type Label = 'bug' | 'feature' | 'chore';

export const STATUSES: readonly Status[] = ['backlog', 'todo', 'doing', 'done'];
export const LABELS: readonly Label[] = ['bug', 'feature', 'chore'];

export const STATUS_NAMES: Record<Status, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  doing: 'Doing',
  done: 'Done',
};

export interface Counts {
  backlog: number;
  todo: number;
  doing: number;
  done: number;
  total: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  position: number;
  created_at: string;
}

/** What the project list returns: a project plus its per-column tallies. */
export interface ProjectSummary extends Project {
  counts: Counts;
}

export interface Task {
  id: string;
  project_id: string;
  title: string;
  description: string;
  label: Label | null;
  status: Status;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface BoardData {
  project: Project;
  tasks: Task[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const payload: unknown = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : response.statusText;
    throw new ApiError(response.status, message);
  }

  return payload as T;
}

export interface TaskPatch {
  title?: string;
  description?: string;
  label?: Label | null;
}

export interface NewTask {
  title: string;
  description?: string;
  label?: Label | null;
  status?: Status;
}

export interface ProjectPatch {
  name?: string;
  description?: string;
}

export const api = {
  session: () => request<{ authenticated: boolean }>('GET', '/auth/me'),
  login: (password: string) =>
    request<{ authenticated: boolean }>('POST', '/auth/login', { password }),
  logout: () => request<{ authenticated: boolean }>('POST', '/auth/logout'),

  listProjects: () => request<ProjectSummary[]>('GET', '/projects'),
  createProject: (name: string, description: string) =>
    request<ProjectSummary>('POST', '/projects', { name, description }),
  patchProject: (id: string, patch: ProjectPatch) =>
    request<ProjectSummary>('PATCH', `/projects/${id}`, patch),
  deleteProject: (id: string) => request<void>('DELETE', `/projects/${id}`),

  board: (id: string) => request<BoardData>('GET', `/projects/${id}`),
  createTask: (projectId: string, task: NewTask) =>
    request<Task>('POST', `/projects/${projectId}/tasks`, task),
  patchTask: (id: string, patch: TaskPatch) => request<Task>('PATCH', `/tasks/${id}`, patch),
  moveTask: (id: string, status: Status, index: number) =>
    request<Task>('POST', `/tasks/${id}/move`, { status, index }),
  deleteTask: (id: string) => request<void>('DELETE', `/tasks/${id}`),
};
