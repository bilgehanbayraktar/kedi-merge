/** One location: its room with a slot per task, silhouettes until the decor is bought. */
import Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import type { LocationDef, TaskDef } from '../../core/types';
import { COLORS, LAYOUT, shade } from '../theme';
import { dimBackground } from './dim';
import { Button } from '../ui/Button';
import { makeIcon } from '../ui/icon';
import { Panel } from '../ui/Panel';
import { makeText } from '../ui/text';
import { MAP_HEIGHT, MAP_WIDTH } from './layout';
import type { Target } from './mapView';

export const DECOR_SIZE = 160;

/** Placeholder rooms until `bg:{id}` paintings exist: wall and floor colours. */
const ROOMS: Record<string, [number, number]> = {
  ev: [0xfbe4d0, 0xd9ab7e],
  kafe: [0xf3e6d8, 0xb98d6b],
  bar: [0x8d6a86, 0x6a4c4a],
  balkon: [0xcfe8f5, 0xc9b39a],
};

export interface LocationActions {
  back: () => void;
  choose: (task: TaskDef) => void;
}

export function drawLocation(
  scene: Phaser.Scene,
  game: Game,
  assets: AssetRegistry,
  location: LocationDef,
  freshTaskId: string | null,
  popMs: number,
  actions: LocationActions,
): Target[] {
  const offset = Math.max(0, Math.round((LAYOUT.gameHeight - MAP_HEIGHT) / 2));
  const [wall, floor] = ROOMS[location.id] ?? [0xfbe4d0, 0xd9ab7e];
  const room = scene.add.graphics();
  room.fillStyle(shade(wall), 1).fillRect(0, 0, MAP_WIDTH, offset + 480);
  room.fillStyle(shade(floor), 1).fillRect(0, offset + 480, MAP_WIDTH, LAYOUT.gameHeight);
  const bg = assetKeys.bg(location.id);
  if (assets.has(bg)) {
    scene.add.image(0, offset, bg).setOrigin(0).setDisplaySize(MAP_WIDTH, MAP_HEIGHT);
    dimBackground(scene, 0, offset);
  }

  const tasks = game.map.tasksOf(location.id);
  const done = tasks.filter((t) => game.map.isDone(t.id)).length;
  new Panel(scene, 210, 126, 300, 92);
  makeText(scene, 360, 156, location.name, { fontSize: '36px', fontStyle: 'bold' }).setOrigin(0.5);
  makeText(scene, 360, 195, done === tasks.length ? 'Tamamlandı ✓' : `${done}/${tasks.length}`, {
    fontSize: '24px',
  }).setOrigin(0.5);
  new Button(scene, 102, 160, 164, 64, '‹ Harita', actions.back);

  // Lower slots are drawn last so they overlap the ones behind them.
  return [...tasks]
    .sort((a, b) => a.slot.y - b.slot.y)
    .map((task) => {
      const x = task.slot.x;
      const y = offset + task.slot.y;
      const bought = game.map.isDone(task.id);
      const art = drawDecor(scene, assets, task, x, y, bought);
      if (bought) {
        if (task.id === freshTaskId) popIn(scene, art, popMs);
        return { rect: { x: 0, y: 0, width: 0, height: 0 }, run: () => {} };
      }
      drawPrice(scene, assets, task, x, y + 74, game.map.taskStatus(task.id) === 'ok');
      return {
        rect: { x: x - 90, y: y - 70, width: 180, height: 186 },
        run: () => actions.choose(task),
      };
    });
}

/** The decor sprite, or a labelled placeholder; faded to a silhouette while not bought. */
export function drawDecor(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  task: TaskDef,
  x: number,
  y: number,
  bought: boolean,
): Phaser.GameObjects.Container {
  const box = scene.add.container(x, y);
  const key = assetKeys.decor(task.decorId);
  if (assets.has(key)) {
    const image = scene.add.image(0, 0, key).setDisplaySize(DECOR_SIZE, DECOR_SIZE);
    if (!bought) image.setTintFill(COLORS.silhouette).setAlpha(0.3);
    box.add(image);
    return box;
  }
  const g = scene.add.graphics();
  g.fillStyle(bought ? COLORS.accent : COLORS.silhouette, bought ? 1 : 0.25);
  g.fillRoundedRect(-60, -50, 120, 110, 24);
  if (bought) g.lineStyle(6, COLORS.paper, 1).strokeRoundedRect(-60, -50, 120, 110, 24);
  box.add(g);
  const text = makeText(scene, 0, 5, task.name, {
    fontSize: '22px',
    fontStyle: 'bold',
    color: COLORS.textLight,
    align: 'center',
    wordWrap: { width: 110 },
  }).setOrigin(0.5);
  box.add(text);
  return box;
}

function drawPrice(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  task: TaskDef,
  x: number,
  y: number,
  affordable: boolean,
): void {
  new Panel(scene, x - 88, y - 24, 176, 48, {
    radius: 24,
    stroke: affordable ? COLORS.ready : COLORS.panelStroke,
  });
  const bold = { fontSize: '22px', fontStyle: 'bold' };
  makeIcon(scene, assets, 'star', x - 62, y, 34);
  makeText(scene, x - 42, y, String(task.costStars), bold).setOrigin(0, 0.5);
  makeIcon(scene, assets, 'coin', x + 8, y, 30);
  makeText(scene, x + 28, y, String(task.costCoins), bold).setOrigin(0, 0.5);
}

/** New decor grows into place with a small burst. */
function popIn(scene: Phaser.Scene, art: Phaser.GameObjects.Container, ms: number): void {
  art.setScale(0.2);
  scene.tweens.add({ targets: art, scale: 1, duration: ms, ease: 'Back.easeOut' });
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const dot = scene.add.circle(art.x, art.y, 9, i % 2 ? COLORS.star : COLORS.accent);
    scene.tweens.add({
      targets: dot,
      x: art.x + Math.cos(angle) * 130,
      y: art.y + Math.sin(angle) * 110,
      alpha: 0,
      scale: 0.3,
      duration: ms * 1.4,
      ease: 'Cubic.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}
