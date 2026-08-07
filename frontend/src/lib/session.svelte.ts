import { ApiError, api } from './api';

export const session = $state({
  authenticated: false,
  ready: false,
  busy: false,
  error: '',
});

export async function refreshSession() {
  try {
    session.authenticated = (await api.session()).authenticated;
  } catch {
    session.authenticated = false;
  } finally {
    session.ready = true;
  }
}

export async function login(password: string) {
  session.busy = true;
  session.error = '';
  try {
    await api.login(password);
    session.authenticated = true;
  } catch (error) {
    session.error =
      error instanceof ApiError && error.status === 401
        ? 'Wrong password.'
        : 'Could not reach the server.';
  } finally {
    session.busy = false;
  }
}

export async function logout() {
  try {
    await api.logout();
  } finally {
    session.authenticated = false;
  }
}

/** Any 401 from a later call means the cookie lapsed - bounce to the login screen. */
export function handleAuthError(error: unknown): boolean {
  if (error instanceof ApiError && error.status === 401) {
    session.authenticated = false;
    return true;
  }
  return false;
}
