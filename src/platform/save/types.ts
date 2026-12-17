import type { GameState } from '../../core/types';

export const SAVE_VERSION = 4;

export interface Settings {
  sound: boolean;
  music: boolean;
  /** The final screen has been shown and closed. */
  finalSeen: boolean;
  /** One-time shop products the player has already looked at; new ones put a dot on the shop tab. */
  seenProducts: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  music: true,
  finalSeen: false,
  seenProducts: [],
};

export interface SaveData {
  saveVersion: number;
  /** Size `state.cells` was laid out for (since version 2). */
  board: { cols: number; rows: number };
  state: GameState;
  settings: Settings;
}
