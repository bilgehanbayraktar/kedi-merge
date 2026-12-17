/**
 * Seasonal theme: on in its part of the year, or as the player chose. Independent of the light and
 * dark theme. Kept in its own storage key so index.html can read it before the game.
 */
import type { ThemeStorage } from './theme';

export type SeasonPreference = 'auto' | 'on' | 'off';

/** index.html reads this key too. */
export const SEASON_KEY = 'kedi-merge:season';

export interface SeasonRules {
  id: string;
  /** What applies until the player chooses. */
  mode: SeasonPreference;
  /** First and last day, "MM-DD", both included. A start after the end runs over New Year. */
  start: string;
  end: string;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Is this day, in the device's own time zone, part of the season? */
export function inSeason(date: Date, { start, end }: Pick<SeasonRules, 'start' | 'end'>): boolean {
  const day = `${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return start <= end ? day >= start && day <= end : day >= start || day <= end;
}

export function resolveSeason(
  preference: SeasonPreference,
  rules: SeasonRules,
  date: Date,
): string | null {
  const on = preference === 'auto' ? inSeason(date, rules) : preference === 'on';
  return on ? rules.id : null;
}

export function readSeasonPreference(
  storage: ThemeStorage,
  fallback: SeasonPreference,
): SeasonPreference {
  try {
    const value = storage.getItem(SEASON_KEY);
    return value === 'auto' || value === 'on' || value === 'off' ? value : fallback;
  } catch {
    return fallback;
  }
}

export class SeasonController {
  private chosen: SeasonPreference;
  private shown: string | null;

  /** `apply` runs whenever the visible season changes (not for the initial one). */
  constructor(
    private storage: ThemeStorage,
    private rules: SeasonRules,
    private now: () => number,
    private apply: () => void = () => {},
  ) {
    this.chosen = readSeasonPreference(storage, rules.mode);
    this.shown = this.resolve();
  }

  get preference(): SeasonPreference {
    return this.chosen;
  }
  /** Id of the season on screen, or null. */
  get active(): string | null {
    return this.shown;
  }

  /** Returns true when the visible season changed. */
  set(preference: SeasonPreference): boolean {
    this.chosen = preference;
    try {
      this.storage.setItem(SEASON_KEY, preference);
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
    return this.refresh();
  }

  /** The date may have moved on since the last look. Returns true when the season changed. */
  refresh(): boolean {
    const next = this.resolve();
    if (next === this.shown) return false;
    this.shown = next;
    this.apply();
    return true;
  }

  private resolve(): string | null {
    return resolveSeason(this.chosen, this.rules, new Date(this.now()));
  }
}
