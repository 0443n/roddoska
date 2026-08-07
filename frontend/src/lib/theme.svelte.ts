export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'rodd-theme';
const query = matchMedia('(prefers-color-scheme: dark)');

function stored(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export const theme = $state({ choice: stored() });

/** Matches --bg in app.css: the colour the OS paints its own chrome with. */
const BAR = { light: '#f4f2ed', dark: '#121110' } as const;

export function resolved(): 'light' | 'dark' {
  if (theme.choice !== 'system') return theme.choice;
  return query.matches ? 'dark' : 'light';
}

function apply() {
  const value = resolved();
  document.documentElement.dataset.theme = value;
  // Keeps the status bar of an installed app in step with the chosen theme,
  // rather than with the system one.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[value]);
}

export function setTheme(choice: ThemeChoice) {
  theme.choice = choice;
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    /* storage unavailable - the choice still applies for this session */
  }
  apply();
}

/** Follow the OS while the choice is "system". */
query.addEventListener('change', () => {
  if (theme.choice === 'system') apply();
});

apply();
