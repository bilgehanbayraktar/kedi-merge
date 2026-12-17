import { describe, expect, it } from 'vitest';
import { formatCountdown, xpProgress, formatWait, upper } from './format';

describe('upper case', () => {
  it('keeps the dot of the Turkish i', () => {
    expect(upper('Şanti')).toBe('ŞANTİ');
    expect(upper('Yılbaşı üreticisi')).toBe('YILBAŞI ÜRETİCİSİ');
  });
});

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

describe('formatWait', () => {
  it('shows hours and minutes', () => {
    expect(formatWait(20 * 3_600_000)).toBe('20 sa 0 dk');
    expect(formatWait(5 * 60_000)).toBe('5 dk');
    expect(formatWait(1000)).toBe('<1 dk');
  });
});
