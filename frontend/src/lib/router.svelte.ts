export const route = $state({ path: location.pathname });

export function navigate(path: string) {
  if (path === route.path) return;
  history.pushState({}, '', path);
  route.path = path;
}

addEventListener('popstate', () => {
  route.path = location.pathname;
});

/** `/p/<uuid>` is a board, anything else is the project list. */
export function projectIdOf(path: string): string | null {
  const match = /^\/p\/([0-9a-f-]{36})$/i.exec(path);
  return match ? match[1] : null;
}
