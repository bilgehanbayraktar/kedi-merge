import Phaser from 'phaser';
import { AssetRegistry } from './assets/registry';
import { SilentAudio } from './audio/AudioService';
import { EventBus } from './core/eventBus';
import { Game } from './core/game';
import { mathRandomRng } from './core/rng';
import { loadGameData } from './data';
import { resolveFinalMessage } from './platform/finalMessage';
import { registerServiceWorker } from './platform/pwa';
import { SaveSession } from './platform/save/session';
import { SaveStore } from './platform/save/store';
import { DEFAULT_SETTINGS } from './platform/save/types';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './render/theme';
import { UiState } from './render/ui/UiState';
import { BootScene } from './scenes/BootScene';
import { Selection, setContext } from './scenes/context';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';

function start(): void {
  const { content, config: bundled } = loadGameData();
  const config = {
    ...bundled,
    finalMessage: resolveFinalMessage(import.meta.env.VITE_FINAL_MESSAGE, bundled.finalMessage),
  };
  const bus = new EventBus((e) => console.error(e));
  const store = new SaveStore(window.localStorage, content);
  const loaded = store.load();
  const game = loaded
    ? Game.fromState(content, mathRandomRng, bus, loaded.state)
    : Game.newGame(content, mathRandomRng, bus, Date.now());
  const settings = loaded?.settings ?? DEFAULT_SETTINGS;
  const save = new SaveSession(store, content, () => game.snapshot(), settings, bus);
  save.flush(); // a new game must survive an immediate reload
  const audio = new SilentAudio();
  audio.setSound(settings.sound);
  audio.setMusic(settings.music);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save.flush();
  });
  window.addEventListener('pagehide', () => save.flush());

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
    game,
    save,
    audio,
    bus,
    config,
    ui: new UiState(),
    selection: new Selection(),
    now: () => Date.now(),
    assets: new AssetRegistry(),
  });
}

try {
  registerServiceWorker();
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
