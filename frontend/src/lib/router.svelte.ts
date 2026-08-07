export const route = $state({ path: location.pathname });

/** How many entries this app has pushed and not yet popped. */
let depth = 0;

export function navigate(path: string) {
  if (path === route.path) return;
  history.pushState({}, '', path);
  depth += 1;
  route.path = path;
}

/**
 * Returns to wherever the user came from. With nothing of ours left on the
 * stack - a deep link opened cold, or an installed app starting on /settings -
 * `history.back()` would leave the app, so fall back to the project list.
 */
export function back() {
  if (depth > 0) history.back();
  else navigate('/');
}

addEventListener('popstate', () => {
  depth = Math.max(0, depth - 1);
  route.path = location.pathname;
});

/** `/p/<uuid>` is a board, anything else is the project list. */
export function projectIdOf(path: string): string | null {
  const match = /^\/p\/([0-9a-f-]{36})$/i.exec(path);
  return match ? match[1] : null;
}

export function isSettings(path: string): boolean {
  return path === '/settings';
}
