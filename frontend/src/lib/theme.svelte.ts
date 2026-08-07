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

export function resolved(): 'light' | 'dark' {
  if (theme.choice !== 'system') return theme.choice;
  return query.matches ? 'dark' : 'light';
}

function apply() {
  document.documentElement.dataset.theme = resolved();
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
