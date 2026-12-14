import { describe, expect, it } from 'vitest';
import { readPreference, resolveTheme, ThemeController, THEME_KEY } from './theme';

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

function system(dark: boolean) {
  const listeners: (() => void)[] = [];
  const query = {
    matches: dark,
    addEventListener: (_: 'change', l: () => void) => void listeners.push(l),
    flip(value: boolean) {
      query.matches = value;
      for (const l of listeners) l();
    },
  };
  return query;
}

describe('theme resolution', () => {
  it('follows the device only when automatic', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('theme preference', () => {
  it('is automatic until chosen, and survives a reload', () => {
    const storage = memory();
    expect(readPreference(storage)).toBe('auto');
    new ThemeController(storage, system(false)).set('dark');
    expect(storage.data.get(THEME_KEY)).toBe('dark');
    const next = new ThemeController(storage, system(false));
    expect(next.preference).toBe('dark');
    expect(next.name).toBe('dark');
  });

  it('ignores a broken value and a throwing storage', () => {
    const storage = memory();
    storage.setItem(THEME_KEY, 'mor');
    expect(readPreference(storage)).toBe('auto');
    const broken = {
      getItem: (): string | null => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    const controller = new ThemeController(broken, system(true));
    expect(controller.name).toBe('dark');
    expect(controller.set('light')).toBe(true);
    expect(controller.name).toBe('light');
  });

  it('applies only real changes, including device changes while automatic', () => {
    const device = system(false);
    const seen: string[] = [];
    const controller = new ThemeController(memory(), device, (n) => seen.push(n));
    expect(controller.set('light')).toBe(false);
    device.flip(true); // fixed to light: ignored
    expect(seen).toEqual([]);
    expect(controller.set('auto')).toBe(true);
    device.flip(false);
    expect(seen).toEqual(['dark', 'light']);
  });
});
