import type Phaser from 'phaser';
import type { AssetRegistry } from '../assets/registry';
import type { EventBus } from '../core/eventBus';
import type { Game } from '../core/game';
import type { FullConfig } from '../data/schema';
import type { AudioService } from '../audio/AudioService';
import type { SeasonController } from '../platform/season';
import type { ThemeController } from '../platform/theme';
import type { SaveSession } from '../platform/save/session';
import type { Nav } from '../render/nav';
import type { UiState } from '../render/ui/UiState';

/** Which board entity (item or generator) is selected. Shared by the board and the HUD. */
export class Selection {
  private current: number | null = null;
  private listeners: (() => void)[] = [];

  get id(): number | null {
    return this.current;
  }
  set(id: number | null): void {
    this.current = id;
    for (const l of this.listeners) l();
  }
  onChange(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
}

/** Everything the scenes share. Built once in main.ts. */
export interface AppContext {
  game: Game;
  bus: EventBus;
  config: FullConfig;
  ui: UiState;
  nav: Nav;
  theme: ThemeController;
  season: SeasonController;
  /** Set while the theme or the season changes from the settings popup, so it can be shown again. */
  reopenSettings: boolean;
  /** Locations whose lock still has to be seen breaking on the map. */
  freshUnlocks: Set<string>;
  /** Short on-screen message. Filled by ShellScene. */
  toast: (message: string) => void;
  selection: Selection;
  save: SaveSession;
  audio: AudioService;
  /** Wall clock in ms. The core never reads time itself. */
  now: () => number;
  /** Filled by BootScene once sprites are loaded. */
  assets: AssetRegistry;
}

const KEY = 'app';

export function setContext(game: Phaser.Game, ctx: AppContext): void {
  game.registry.set(KEY, ctx);
}

export function getContext(scene: Phaser.Scene): AppContext {
  return scene.registry.get(KEY) as AppContext;
}
