import { describe, expect, it } from 'vitest';
import {
  inSeason,
  readSeasonPreference,
  resolveSeason,
  SeasonController,
  SEASON_KEY,
  type SeasonRules,
} from './season';

const RULES: SeasonRules = { id: 'yilbasi', mode: 'auto', start: '12-15', end: '01-06' };
const day = (text: string, time = '12:00:00') => new Date(`${text}T${time}`);

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('season dates', () => {
  it.each([
    ['2026-12-14', false],
    ['2026-12-15', true],
    ['2026-12-31', true],
    ['2027-01-01', true],
    ['2027-01-06', true],
    ['2027-01-07', false],
    ['2027-07-01', false],
  ])('%s over New Year: %s', (date, expected) => {
    expect(inSeason(day(date), RULES)).toBe(expected);
  });

  it('covers the first and the last day whole', () => {
    expect(inSeason(day('2026-12-15', '00:00:00'), RULES)).toBe(true);
    expect(inSeason(day('2027-01-06', '23:59:59'), RULES)).toBe(true);
  });

  it('handles a range within one year', () => {
    const summer = { start: '06-01', end: '08-31' };
    expect(inSeason(day('2026-07-10'), summer)).toBe(true);
    expect(inSeason(day('2026-05-31'), summer)).toBe(false);
    expect(inSeason(day('2026-12-20'), summer)).toBe(false);
  });

  it('only automatic looks at the date', () => {
    const [winter, summer] = [day('2026-12-20'), day('2026-07-01')];
    expect(resolveSeason('auto', RULES, winter)).toBe('yilbasi');
    expect(resolveSeason('auto', RULES, summer)).toBeNull();
    expect(resolveSeason('on', RULES, summer)).toBe('yilbasi');
    expect(resolveSeason('off', RULES, winter)).toBeNull();
  });
});

describe('season preference', () => {
  it('follows the config until chosen, and survives a reload', () => {
    const storage = memory();
    const now = () => day('2026-07-01').getTime();
    expect(readSeasonPreference(storage, 'off')).toBe('off');
    expect(new SeasonController(storage, RULES, now).set('on')).toBe(true);
    expect(storage.data.get(SEASON_KEY)).toBe('on');
    const next = new SeasonController(storage, RULES, now);
    expect(next.preference).toBe('on');
    expect(next.active).toBe('yilbasi');
  });

  it('ignores a broken value and a throwing storage', () => {
    const storage = memory();
    storage.setItem(SEASON_KEY, 'bahar');
    expect(readSeasonPreference(storage, 'auto')).toBe('auto');
    const fail = (): never => {
      throw new Error('no');
    };
    const now = () => day('2026-12-20').getTime();
    const controller = new SeasonController({ getItem: fail, setItem: fail }, RULES, now);
    expect(controller.active).toBe('yilbasi');
    expect(controller.set('off')).toBe(true);
    expect(controller.active).toBeNull();
  });

  it('applies only real changes, including the season ending while the game is open', () => {
    let today = day('2027-01-06').getTime();
    let applied = 0;
    const controller = new SeasonController(
      memory(),
      RULES,
      () => today,
      () => applied++,
    );
    expect(controller.set('on')).toBe(false);
    expect(controller.set('auto')).toBe(false);
    expect(controller.refresh()).toBe(false);
    today = day('2027-01-07').getTime();
    expect(controller.refresh()).toBe(true);
    expect(controller.active).toBeNull();
    expect(applied).toBe(1);
  });
});
