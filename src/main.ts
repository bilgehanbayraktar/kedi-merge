import Phaser from 'phaser';
import { AssetRegistry } from './assets/registry';
import { EventBus } from './core/eventBus';
import { Game } from './core/game';
import { mathRandomRng } from './core/rng';
import { loadGameData } from './data';
import { createAnimator } from './fx';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './render/theme';
import { UiState } from './render/ui/UiState';
import { BootScene } from './scenes/BootScene';
import { Selection, setContext } from './scenes/context';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';

function start(): void {
  const { content, config } = loadGameData();
  const bus = new EventBus((e) => console.error(e));
  const phaser = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: COLORS.bg,
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, GameScene, UIScene],
  });
  setContext(phaser, {
    game: Game.newGame(content, mathRandomRng, bus, Date.now()),
    bus,
    config,
    animator: createAnimator(config.animator),
    ui: new UiState(),
    selection: new Selection(),
    now: () => Date.now(),
    assets: new AssetRegistry(),
  });
}

try {
  start();
} catch (e) {
  // Content errors are readable; show them on screen while developing.
  const root = document.getElementById('game');
  if (root) {
    const message = import.meta.env.DEV ? String(e) : 'Oyun açılamadı.';
    root.appendChild(Object.assign(document.createElement('pre'), { textContent: message }));
  }
  throw e;
}
