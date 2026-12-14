import type { EventBus } from '../../core/eventBus';
import type { GameEventName } from '../../core/events';
import type { GameContent, GameState } from '../../core/types';
import { decodeSave, encodeSave } from './codec';
import type { SaveStore } from './store';
import type { Settings, SaveData } from './types';

/** A real save is a few kilobytes; anything far larger is not one. */
const MAX_IMPORT_CHARS = 100_000;
export const SAVE_DELAY_MS = 500;

// A Record so that adding an event to events.ts fails to compile until it is listed here.
const EVENTS: Record<GameEventName, true> = {
  ItemMoved: true,
  ItemsSwapped: true,
  ItemsMerged: true,
  ItemSpawned: true,
  SpawnFailed: true,
  ItemRemoved: true,
  ItemSold: true,
  EnergyChanged: true,
  CoinsChanged: true,
  XpGained: true,
  LevelUp: true,
  OrderCreated: true,
  OrderCompleted: true,
  ChainMaxReached: true,
  FinalUnlocked: true,
  ShopPurchased: true,
  StarsChanged: true,
  TaskCompleted: true,
  LocationUnlocked: true,
  LocationCompleted: true,
  CellUnlocked: true,
  GeneratorPlaced: true,
};

/** Autosave plus the player-facing save actions. */
export class SaveSession {
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Set before a reload so a late autosave cannot undo a reset or import. */
  private closed = false;

  constructor(
    private store: SaveStore,
    private content: GameContent,
    private getState: () => GameState,
    private current: Settings,
    bus: EventBus,
  ) {
    for (const name of Object.keys(EVENTS) as GameEventName[]) bus.on(name, () => this.schedule());
  }

  get settings(): Readonly<Settings> {
    return this.current;
  }

  updateSettings(patch: Partial<Settings>): void {
    this.current = { ...this.current, ...patch };
    this.schedule();
  }

  /** Debounced save. */
  schedule(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), SAVE_DELAY_MS);
  }

  /** Save right now (page hidden). */
  flush(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (!this.closed) this.store.save(this.exportText());
  }

  exportText(): string {
    return encodeSave(this.getState(), this.current, this.content.config.board);
  }

  /**
   * Replaces the stored save. Returns false for unusable text. The caller reloads on success.
   * The text comes from outside: only what passes the schema is stored, re-encoded, so unknown
   * fields never reach storage.
   */
  importText(text: string): boolean {
    const input = text.trim();
    if (input.length > MAX_IMPORT_CHARS) return false;
    let data: SaveData;
    try {
      data = decodeSave(input, this.content);
    } catch {
      return false;
    }
    this.flush(); // the game being replaced ends up in the backup slot
    this.closed = true;
    this.store.save(encodeSave(data.state, data.settings, data.board));
    return true;
  }

  /** Deletes every save. The caller reloads. */
  reset(): void {
    this.closed = true;
    this.store.reset();
  }
}
