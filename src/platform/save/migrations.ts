import { SAVE_VERSION } from './types';

type Raw = Record<string, unknown>;
/** `MIGRATIONS[n]` turns a version n save into version n+1. */
export type Migrations = Record<number, (save: Raw) => Raw>;

/**
 * Add an entry here (and bump SAVE_VERSION) whenever the save gains or changes a field, e.g.
 * `1: (s) => ({ ...s, city: {} })`.
 */
export const MIGRATIONS: Migrations = {
  // Version 1 did not record the board size; it was always 7x9.
  1: (s) => ({ ...s, board: { cols: 7, rows: 9 } }),
  // Version 3 (Faz 5): stars, map progress, unlocked cells, shop state.
  2: (s) => {
    const state = (s.state ?? {}) as Raw;
    const orders = Array.isArray(state.orders) ? (state.orders as Raw[]) : [];
    return {
      ...s,
      state: {
        ...state,
        stars: 0,
        completedTasks: [],
        unlockedLocations: [],
        unlockedCells: [],
        shopState: { dailyGiftAt: null },
        orders: orders.map((o) => ({ ...o, rewardStars: starsForVersion2Order(o) })),
      },
    };
  },
  // Version 4 (M19): the generators the player has. The game adds those on the board when it loads,
  // and until now there were no others.
  3: (s) => ({ ...s, state: { ...((s.state ?? {}) as Raw), ownedGenerators: [] } }),
};

/** The star rule as it was when stars arrived; open orders get what a new one would pay. */
function starsForVersion2Order(order: Raw): number {
  const reqs = Array.isArray(order.requirements) ? (order.requirements as Raw[]) : [];
  const highest = Math.max(0, ...reqs.map((r) => Number(r.level) || 0));
  return highest >= 7 ? 3 : highest >= 5 ? 2 : 1;
}

export function migrate(
  raw: unknown,
  migrations: Migrations = MIGRATIONS,
  target: number = SAVE_VERSION,
): Raw {
  if (typeof raw !== 'object' || raw === null) throw new Error('save is not an object');
  let save = raw as Raw;
  let version = save.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    throw new Error('save has no valid saveVersion');
  if (version > target) throw new Error(`save version ${version} is newer than this game`);
  while (version < target) {
    const step = migrations[version];
    if (!step) throw new Error(`no migration from version ${version}`);
    save = { ...step(save), saveVersion: ++version };
  }
  return save;
}
