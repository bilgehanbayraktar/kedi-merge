/** Theme preference. Kept in its own storage key so index.html can read it before the game. */
import type { ThemeName } from '../render/palette';

export type ThemePreference = 'auto' | 'light' | 'dark';

/** index.html reads this key too. */
export const THEME_KEY = 'kedi-merge:theme';

export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The part of a MediaQueryList for `(prefers-color-scheme: dark)` that is used. */
export interface DarkQuery {
  readonly matches: boolean;
  addEventListener(type: 'change', listener: () => void): void;
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ThemeName {
  if (preference !== 'auto') return preference;
  return systemDark ? 'dark' : 'light';
}

export function readPreference(storage: ThemeStorage): ThemePreference {
  try {
    const value = storage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export class ThemeController {
  private chosen: ThemePreference;
  private shown: ThemeName;

  /** `apply` runs whenever the visible theme changes (not for the initial one). */
  constructor(
    private storage: ThemeStorage,
    private system: DarkQuery,
    private apply: (name: ThemeName) => void = () => {},
  ) {
    this.chosen = readPreference(storage);
    this.shown = resolveTheme(this.chosen, system.matches);
    system.addEventListener('change', () => this.update());
  }

  get preference(): ThemePreference {
    return this.chosen;
  }
  get name(): ThemeName {
    return this.shown;
  }

  /** Returns true when the visible theme changed. */
  set(preference: ThemePreference): boolean {
    this.chosen = preference;
    try {
      this.storage.setItem(THEME_KEY, preference);
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
    return this.update();
  }

  private update(): boolean {
    const next = resolveTheme(this.chosen, this.system.matches);
    if (next === this.shown) return false;
    this.shown = next;
    this.apply(next);
    return true;
  }
}
