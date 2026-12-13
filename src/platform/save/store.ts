import type { GameContent } from '../../core/types';
import { decodeSave } from './codec';
import type { SaveData } from './types';

export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// Prefixed: every GitHub Pages project of an account shares one origin.
export const KEYS = {
  save: 'kedi-merge:save',
  backup: 'kedi-merge:save_backup',
  unreadable: 'kedi-merge:save_unreadable',
};

/** Reads and writes saves. Storage failures (quota, private mode) never crash the game. */
export class SaveStore {
  constructor(
    private storage: KeyValue,
    private content: GameContent,
  ) {}

  /** The main save, else the backup, else null. An unreadable main save is kept aside. */
  load(): SaveData | null {
    const main = this.read(KEYS.save);
    const fromMain = this.decode(main);
    if (fromMain) return fromMain;
    if (main !== null) this.write(KEYS.unreadable, main);
    return this.decode(this.read(KEYS.backup));
  }

  /** Writes a save; the previous good one becomes the backup. */
  save(text: string): void {
    const previous = this.read(KEYS.save);
    if (previous !== null && this.decode(previous)) this.write(KEYS.backup, previous);
    this.write(KEYS.save, text);
  }

  reset(): void {
    for (const key of Object.values(KEYS)) {
      try {
        this.storage.removeItem(key);
      } catch {
        /* nothing to do */
      }
    }
  }

  private decode(text: string | null): SaveData | null {
    if (text === null) return null;
    try {
      return decodeSave(text, this.content);
    } catch (e) {
      console.warn('unreadable save', e);
      return null;
    }
  }

  private read(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch (e) {
      console.warn('could not save', e);
    }
  }
}
