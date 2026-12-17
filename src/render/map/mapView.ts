/** The overview: painted background with one node per location. */
import Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import type { LocationDef, Point } from '../../core/types';
import { COLORS, LAYOUT, shade } from '../theme';
import { dimBackground } from './dim';
import { Panel } from '../ui/Panel';
import { makeText } from '../ui/text';
import { MAP_HEIGHT, MAP_WIDTH, NODE_SIZE, nodeRect, type Rect } from './layout';

export interface Target {
  rect: Rect;
  run: () => void;
  /** The content position behind it, so the position editor can move it. */
  point?: Point;
}

export interface MapActions {
  open: (locationId: string) => void;
  locked: (location: LocationDef) => void;
}

export function drawMap(
  scene: Phaser.Scene,
  game: Game,
  assets: AssetRegistry,
  actions: MapActions,
): Target[] {
  // Colour above the painting on screens taller than it.
  const under = scene.add.graphics();
  under.fillStyle(COLORS.sky, 1).fillRect(0, -LAYOUT.gameHeight, MAP_WIDTH, LAYOUT.gameHeight);
  under.fillStyle(COLORS.grass, 1).fillRect(0, MAP_HEIGHT, MAP_WIDTH, LAYOUT.gameHeight);
  const bg = assets.texture(assetKeys.bg('harita'));
  if (bg) scene.add.image(0, 0, bg).setOrigin(0).setDisplaySize(MAP_WIDTH, MAP_HEIGHT);
  else under.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  dimBackground(scene, 0, 0);

  return game.map.locations.map((location) => {
    const { x, y } = location.node;
    const unlocked = game.map.isUnlocked(location.id);
    drawNode(scene, assets, location, unlocked);

    const tasks = game.map.tasksOf(location.id);
    const done = tasks.filter((t) => game.map.isDone(t.id)).length;
    const label = unlocked
      ? `${location.name}  ${done}/${tasks.length}`
      : `${location.name} · Seviye ${location.unlockLevel}`;
    const text = makeText(scene, x, y + 24, label, {
      fontSize: '26px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const pill = new Panel(scene, x - text.width / 2 - 18, y + 2, text.width + 36, 44, {
      radius: 22,
    });
    pill.setDepth(1);
    text.setDepth(2);

    if (!unlocked) drawLock(scene, x, y - NODE_SIZE / 2);
    else if (done === tasks.length) drawCheck(scene, x + 70, y - NODE_SIZE + 40);
    else if (tasks.some((t) => game.map.taskStatus(t.id) === 'ok'))
      scene.add
        .circle(x + 70, y - NODE_SIZE + 40, 16, COLORS.badge)
        .setStrokeStyle(4, COLORS.paper);

    return {
      rect: nodeRect(location.node),
      point: location.node,
      run: () => (unlocked ? actions.open(location.id) : actions.locked(location)),
    };
  });
}

function drawNode(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  location: LocationDef,
  unlocked: boolean,
): void {
  const { x, y } = location.node;
  const key = assets.texture(assetKeys.map(location.id));
  if (key) {
    scene.add
      .image(x, y + 1, unlocked ? key : grayscale(scene, key))
      .setOrigin(0.5, 1)
      .setDisplaySize(NODE_SIZE, NODE_SIZE);
    return;
  }
  const color = unlocked ? COLORS.accent : shade(0x9a9a9a);
  scene.add.circle(x, y - 70, 70, color).setStrokeStyle(6, COLORS.paper);
  makeText(scene, x, y - 70, location.name.charAt(0), {
    fontSize: '64px',
    fontStyle: 'bold',
    color: COLORS.textLight,
  }).setOrigin(0.5);
}

/** A grey copy of a loaded texture, made once. */
function grayscale(scene: Phaser.Scene, key: string): string {
  const grey = `${key}:gri`;
  if (scene.textures.exists(grey)) return grey;
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const canvas = scene.textures.createCanvas(grey, source.width, source.height);
  if (!canvas) return key;
  const ctx = canvas.getContext();
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, source.width, source.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const luma = 0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!;
    d[i] = d[i + 1] = d[i + 2] = luma * 0.85 + 20;
  }
  ctx.putImageData(image, 0, 0);
  canvas.refresh();
  return grey;
}

function drawLock(scene: Phaser.Scene, x: number, y: number): void {
  const g = scene.add.graphics().setPosition(x, y);
  g.fillStyle(COLORS.paper, 0.95).fillCircle(0, 0, 38);
  g.lineStyle(8, COLORS.ink, 1).beginPath();
  g.arc(0, -6, 13, Math.PI, 0).strokePath();
  g.lineBetween(-13, -6, -13, 2).lineBetween(13, -6, 13, 2);
  g.fillStyle(COLORS.ink, 1).fillRoundedRect(-20, -2, 40, 28, 7);
}

function drawCheck(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.circle(x, y, 24, COLORS.ready).setStrokeStyle(4, COLORS.paper);
  makeText(scene, x, y, '✓', {
    fontSize: '32px',
    fontStyle: 'bold',
    color: COLORS.textLight,
  }).setOrigin(0.5);
}
