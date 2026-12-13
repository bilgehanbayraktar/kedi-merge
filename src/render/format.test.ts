import { describe, expect, it } from 'vitest';
import { formatCountdown, xpProgress } from './format';

describe('HUD formatting', () => {
  it('formats the energy countdown, rounding up', () => {
    expect(formatCountdown(120_000)).toBe('2:00');
    expect(formatCountdown(59_001)).toBe('1:00');
    expect(formatCountdown(5_000)).toBe('0:05');
    expect(formatCountdown(0)).toBe('0:00');
  });

  it('shows XP progress inside the current level', () => {
    const t = [20, 50, 95];
    expect(xpProgress(0, 1, t)).toEqual({ ratio: 0, label: '0/20' });
    expect(xpProgress(35, 2, t)).toEqual({ ratio: 0.5, label: '15/30' });
    expect(xpProgress(200, 4, t)).toEqual({ ratio: 1, label: 'MAKS' });
  });
});
