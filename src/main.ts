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
import { availableTabs, Nav } from './render/nav';
import { SeasonController } from './platform/season';
import { ThemeController } from './platform/theme';
import { applyDocumentTheme } from './platform/documentTheme';
import { applyPalette, GAME_WIDTH, gameHeightFor, LAYOUT, setGameHeight } from './render/theme';
import { UiState } from './render/ui/UiState';
import { BootScene } from './scenes/BootScene';
import { Selection, setContext, type AppContext } from './scenes/context';
import { GameScene } from './scenes/GameScene';
import { MapScene } from './scenes/MapScene';
import { ShellScene } from './scenes/ShellScene';
import { ShopScene } from './scenes/ShopScene';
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

  // Fixed once: the canvas takes the shape of the screen it starts on.
  const root = document.getElementById('game');
  setGameHeight(gameHeightFor(root?.clientWidth ?? 0, root?.clientHeight ?? 0));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ui = new UiState(reducedMotion ? 0 : config.animator.durations.popup);
  // Declared before the controller; a change can only arrive once the game exists.
  let repaint = () => {};
  const theme = new ThemeController(
    window.localStorage,
    window.matchMedia('(prefers-color-scheme: dark)'),
    () => repaint(),
  );
  const season = new SeasonController(
    window.localStorage,
    config.season,
    () => Date.now(),
    () => repaint(),
  );
  // The app may stay open for days.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) season.refresh();
  });
  const paint = () => {
    applyPalette(theme.name, config.theme.darkDim, season.active);
    applyDocumentTheme();
  };
  paint();

  const phaser = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: LAYOUT.gameHeight,
    // The page behind shows through, so it follows the theme by itself.
    transparent: true,
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // Later entries draw on top.
    scene: [BootScene, GameScene, UIScene, MapScene, ShopScene, ShellScene],
  });
  const ctx: AppContext = {
    game,
    save,
    audio,
    bus,
    config,
    ui,
    theme,
    season,
    reopenSettings: false,
    freshUnlocks: new Set(),
    nav: new Nav(availableTabs(config.features)),
    toast: () => {},
    selection: new Selection(),
    now: () => Date.now(),
    assets: new AssetRegistry(),
  };
  setContext(phaser, ctx);

  // Everything is drawn from core state, so a theme or season change just rebuilds the scenes. Deferred so
  // it never happens inside an input handler of a scene being stopped.
  repaint = () => {
    setTimeout(() => {
      paint();
      ctx.assets.setTheme(season.active);
      if (!phaser.scene.isActive('Shell')) return; // still booting: it will draw in the new colours
      ui.reset();
      for (const key of ['Game', 'UI', 'Map', 'Shop', 'Shell']) phaser.scene.stop(key);
      phaser.scene.start('Game');
    }, 0);
  };
}

try {
  registerServiceWorker();
  start();
} catch (e) {
  // Content errors are readable; show them on screen while developing.
  document.getElementById('splash')?.remove();
  const root = document.getElementById('game');
  if (root) {
    const message = import.meta.env.DEV ? String(e) : 'Oyun açılamadı.';
    root.appendChild(Object.assign(document.createElement('pre'), { textContent: message }));
  }
  throw e;
}
