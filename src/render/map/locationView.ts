/** One location: its room with a slot per task, silhouettes until the decor is bought. */
import Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import type { LocationDef, SlotDef, TaskDef } from '../../core/types';
import { burst } from '../burst';
import { COLORS, LAYOUT, shade } from '../theme';
import { dimBackground } from './dim';
import { Button } from '../ui/Button';
import { makeIcon } from '../ui/icon';
import { Panel } from '../ui/Panel';
import { makeText } from '../ui/text';
import { compareSlots, MAP_WIDTH, ROOM_HEIGHT, roomTop } from './layout';
import { opaqueSpan } from './opaqueSpan';
import type { Target } from './mapView';

export const DECOR_SIZE = 160;
/** Longest painted side of a sprite at scale 1, and where its base sits inside the cell. */
const CONTENT = 144;
const BASE_ORIGIN = 0.95;
const SHADOW_ALPHA = 0.18;
const SILHOUETTE_ALPHA = 0.45;
const TAG_WIDTH = 176;
/** How far below the base of the decor its price tag sits. */
const TAG_DROP = 22;
const POPUP_LOOK = { scale: 1, flipX: false, layer: 'wall' } as const;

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
  const top = roomTop(LAYOUT.tabY);
  drawRoom(scene, assets, location.id, top);

  const tasks = game.map.tasksOf(location.id);
  const done = tasks.filter((t) => game.map.isDone(t.id)).length;
  new Panel(scene, 210, 126, 300, 92);
  makeText(scene, 360, 156, location.name, { fontSize: '36px', fontStyle: 'bold' }).setOrigin(0.5);
  makeText(scene, 360, 195, done === tasks.length ? 'Tamamlandı ✓' : `${done}/${tasks.length}`, {
    fontSize: '24px',
  }).setOrigin(0.5);
  new Button(scene, 102, 160, 164, 64, '‹ Harita', actions.back);

  // The last target wins a tap: price tags over silhouettes, silhouettes over bought decor.
  const owned: Target[] = [];
  const open: Target[] = [];
  const tags: Target[] = [];
  for (const task of [...tasks].sort((a, b) => compareSlots(a.slot, b.slot))) {
    const { slot } = task;
    const y = top + slot.y;
    const bought = game.map.isDone(task.id);
    const art = drawDecor(scene, assets, task, slot.x, y, bought, slot);
    const width = Math.max(180, CONTENT * slot.scale);
    const height = Math.max(130, CONTENT * slot.scale);
    const rect = { x: slot.x - width / 2, y: y - height, width, height };
    if (bought) {
      if (task.id === freshTaskId) popIn(scene, art, popMs);
      owned.push({ rect, point: slot, run: () => {} });
      continue;
    }
    open.push({ rect, point: slot, run: () => actions.choose(task) });
  }

  // Price tags go on top of all the decor, so nothing hides what something costs.
  for (const task of tasks) {
    if (game.map.isDone(task.id)) continue;
    const { slot } = task;
    const y = top + slot.y + TAG_DROP;
    drawPrice(scene, assets, task, slot.x, y, game.map.taskStatus(task.id) === 'ok');
    tags.push({
      rect: { x: slot.x - TAG_WIDTH / 2, y: y - 28, width: TAG_WIDTH, height: 56 },
      point: slot,
      run: () => actions.choose(task),
    });
  }
  return [...owned, ...open, ...tags];
}

/** The painting, with its top and bottom rows stretched over what it does not cover. */
function drawRoom(scene: Phaser.Scene, assets: AssetRegistry, id: string, top: number): void {
  const bg = assets.texture(assetKeys.bg(id));
  if (!bg) {
    const [wall, floor] = ROOMS[id] ?? [0xfbe4d0, 0xd9ab7e];
    const room = scene.add.graphics();
    room.fillStyle(shade(wall), 1).fillRect(0, 0, MAP_WIDTH, top + 480);
    room.fillStyle(shade(floor), 1).fillRect(0, top + 480, MAP_WIDTH, LAYOUT.gameHeight);
    return;
  }
  const texture = scene.textures.get(bg);
  const source = texture.getSourceImage();
  const edge = (name: string, row: number, y: number, height: number) => {
    if (height <= 0) return;
    if (!texture.has(name)) texture.add(name, 0, 0, row, source.width, 1);
    scene.add.image(0, y, bg, name).setOrigin(0).setDisplaySize(MAP_WIDTH, height);
  };
  edge('edge-top', 0, 0, top);
  edge('edge-bottom', source.height - 1, top + ROOM_HEIGHT, LAYOUT.gameHeight - top - ROOM_HEIGHT);
  // '__BASE': once the edge frames exist, the default frame would be one of them.
  scene.add.image(0, top, bg, '__BASE').setOrigin(0).setDisplaySize(MAP_WIDTH, ROOM_HEIGHT);
  dimBackground(scene, 0, 0, LAYOUT.gameHeight);
}

/**
 * The decor sprite, or a labelled placeholder; faded to a silhouette while not bought. `x`/`y` is
 * the bottom centre.
 */
export function drawDecor(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  task: TaskDef,
  x: number,
  y: number,
  bought: boolean,
  look: { scale: number; flipX: boolean; layer: SlotDef['layer'] } = POPUP_LOOK,
): Phaser.GameObjects.Container {
  const box = scene.add.container(x, y);
  const key = assets.texture(assetKeys.decor(task.decorId));
  if (key) {
    const image = scene.add
      .image(0, 0, key)
      .setOrigin(0.5, BASE_ORIGIN)
      .setDisplaySize(DECOR_SIZE * look.scale, DECOR_SIZE * look.scale)
      .setFlipX(look.flipX);
    if (!bought) image.setTintFill(COLORS.silhouette).setAlpha(SILHOUETTE_ALPHA);
    else if (look.layer === 'floor') box.add(drawShadow(scene, key, look));
    box.add(image);
    return box;
  }
  const g = scene.add.graphics();
  g.fillStyle(bought ? COLORS.accent : COLORS.silhouette, bought ? 1 : 0.25);
  g.fillRoundedRect(-60, -110, 120, 110, 24);
  if (bought) g.lineStyle(6, COLORS.paper, 1).strokeRoundedRect(-60, -110, 120, 110, 24);
  box.add(g);
  const text = makeText(scene, 0, -55, task.name, {
    fontSize: '22px',
    fontStyle: 'bold',
    color: COLORS.textLight,
    align: 'center',
    wordWrap: { width: 110 },
  }).setOrigin(0.5);
  box.add(text);
  return box;
}

/** A soft ellipse where the object meets the floor, as wide as what is painted. */
function drawShadow(
  scene: Phaser.Scene,
  key: string,
  look: { scale: number; flipX: boolean },
): Phaser.GameObjects.Graphics {
  const span = opaqueSpan(scene, key);
  const unit = (DECOR_SIZE * look.scale) / span.width;
  const centre = ((span.left + span.right) / 2 - span.width / 2) * unit * (look.flipX ? -1 : 1);
  const width = (span.right - span.left) * unit * 0.9;
  const height = width * 0.34;
  const g = scene.add.graphics();
  g.fillStyle(COLORS.shadow, SHADOW_ALPHA).fillEllipse(centre, -height * 0.4, width, height);
  return g;
}

function drawPrice(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  task: TaskDef,
  x: number,
  y: number,
  affordable: boolean,
): void {
  new Panel(scene, x - TAG_WIDTH / 2, y - 24, TAG_WIDTH, 48, {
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
  burst(scene, art.x, art.y - 60, ms * 1.4, 130);
}
