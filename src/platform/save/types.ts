import type { GameState } from '../../core/types';

export const SAVE_VERSION = 3;

export interface Settings {
  sound: boolean;
  music: boolean;
  /** The final screen has been shown and closed. */
  finalSeen: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, finalSeen: false };

export interface SaveData {
  saveVersion: number;
  /** Size `state.cells` was laid out for (since version 2). */
  board: { cols: number; rows: number };
  state: GameState;
  settings: Settings;
}
