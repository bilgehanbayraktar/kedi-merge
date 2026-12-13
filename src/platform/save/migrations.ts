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
};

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
