/**
 * Single source of truth for all domain events emitted by the core.
 * Render / fx / audio / save layers subscribe; core never knows who listens.
 */
import type { Cell, GeneratorCell, ItemCell, Order } from './types';

export interface GameEvents {
  /** Item or generator moved to an empty cell. */
  ItemMoved: { cell: Cell; from: number; to: number };
  /** Two cells exchanged contents. `a`/`b` are the cell indices; contents are post-swap. */
  ItemsSwapped: { a: number; b: number; cellA: Cell; cellB: Cell };
  /** `from` item merged into `to`; both removed, `result` placed at `to`. */
  ItemsMerged: { from: number; to: number; removed: [ItemCell, ItemCell]; result: ItemCell };
  /** New item appeared. `from` is the generator cell (null for debug/other sources). */
  ItemSpawned: { item: ItemCell; to: number; from: number | null };
  SpawnFailed: { reason: 'board_full' | 'no_energy'; cell: number };
  /** Item left the board without merging. */
  ItemRemoved: { item: ItemCell; cell: number; reason: 'delivered' | 'sold' };
  ItemSold: { item: ItemCell; cell: number; coins: number };
  EnergyChanged: { value: number; max: number; nextInMs: number | null };
  CoinsChanged: { coins: number; delta: number };
  XpGained: { amount: number; xp: number; level: number };
  LevelUp: { level: number };
  OrderCreated: { order: Order };
  OrderCompleted: { order: Order; coins: number; xp: number; stars: number };
  StarsChanged: { stars: number; delta: number };
  TaskCompleted: { taskId: string; locationId: string; decorId: string };
  LocationUnlocked: { locationId: string };
  LocationCompleted: { locationId: string };
  CellUnlocked: { cellId: string };
  /** A new generator appeared on the board (bought, or given by the debug panel). */
  GeneratorPlaced: { cell: GeneratorCell; to: number };
  ChainMaxReached: { chainId: string };
  FinalUnlocked: Record<string, never>;
  ShopPurchased: { shopItemId: string; cost: number };
}

export type GameEventName = keyof GameEvents;
