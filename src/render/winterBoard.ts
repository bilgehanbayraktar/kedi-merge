/** The winter dress of the board: snow in the cells, frozen locks, a string of lights. */
import Phaser from 'phaser';
import { cellCenter, type Board } from './boardLayout';
import type { SeasonLook } from './palette';

const RADIUS = 16;
/** Lights per column, and how far the wire sags between two hooks. */
const BULBS_PER_CELL = 3;
const SAG = 8;
const BLINK_MS = 1500;

const css = (color: number, alpha = 1) =>
  `rgba(${color >> 16}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

type Pen = CanvasRenderingContext2D;

/** Draws a texture once on a canvas: far cheaper per frame than the same shapes as Graphics. */
function bake(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (pen: Pen) => void,
): string {
  // Left over from before the last theme change.
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const canvas = scene.textures.createCanvas(key, width, height);
  if (canvas) {
    draw(canvas.getContext());
    canvas.refresh();
  }
  return key;
}

function roundedRect(pen: Pen, x: number, y: number, size: number): void {
  pen.beginPath();
  pen.moveTo(x + RADIUS, y);
  pen.arcTo(x + size, y, x + size, y + size, RADIUS);
  pen.arcTo(x + size, y + size, x, y + size, RADIUS);
  pen.arcTo(x, y + size, x, y, RADIUS);
  pen.arcTo(x, y, x + size, y, RADIUS);
  pen.closePath();
}

/** A low bank along the bottom of a tile, higher in the corners; `seed` varies the shape. */
function drift(pen: Pen, x: number, y: number, size: number, seed: number, lift: number): void {
  pen.beginPath();
  pen.moveTo(x, y + size);
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const corner = Math.abs(t * 2 - 1) ** 3;
    const bumps = Math.sin(t * 9 + seed * 2.1) * 1.5 + Math.sin(t * 17 + seed) * 0.8;
    pen.lineTo(x + size * t, y + size - (6 + corner * (9 + (seed % 3) * 2) + bumps + lift));
  }
  pen.lineTo(x + size, y + size);
  pen.closePath();
}

/** Snow lying in every cell, as one picture over the tiles. */
export function drawSnowdrifts(
  scene: Phaser.Scene,
  board: Board,
  look: SeasonLook,
): Phaser.GameObjects.Image {
  const { cell, cols, rows, width, height, x, y } = board;
  const key = bake(scene, 'season:drifts', width, height, (pen) => {
    const size = cell - 4;
    for (let i = 0; i < cols * rows; i++) {
      const centre = cellCenter(i, board);
      const left = centre.x - x - size / 2;
      const top = centre.y - y - size / 2;
      pen.save();
      roundedRect(pen, left, top, size);
      pen.clip();
      pen.fillStyle = css(look.snowShade, 0.75);
      drift(pen, left, top, size, i, 3);
      pen.fill();
      pen.fillStyle = css(look.snow);
      drift(pen, left, top, size, i, 0);
      pen.fill();
      // Rime along the top edge.
      pen.lineWidth = 5;
      pen.strokeStyle = css(look.snow, 0.7);
      pen.beginPath();
      pen.moveTo(left + RADIUS * 0.6, top + 1);
      pen.lineTo(left + size - RADIUS * 0.6, top + 1);
      pen.stroke();
      pen.restore();
    }
  });
  return scene.add.image(x, y, key).setOrigin(0);
}

/** A block of ice the size of a tile; the padlock is drawn over it. */
export function iceTexture(scene: Phaser.Scene, size: number, look: SeasonLook): string {
  return bake(scene, 'season:ice', size, size, (pen) => {
    roundedRect(pen, 0, 0, size);
    pen.clip();
    const fill = pen.createLinearGradient(0, 0, size * 0.4, size);
    fill.addColorStop(0, css(look.ice[0]));
    fill.addColorStop(1, css(look.ice[1]));
    pen.fillStyle = fill;
    pen.fillRect(0, 0, size, size);
    // Reflections
    pen.fillStyle = css(look.snow, 0.22);
    for (const [from, width] of [
      [0.12, 0.16],
      [0.36, 0.06],
      [0.95, 0.12],
    ] as const) {
      pen.beginPath();
      pen.moveTo(size * from, 0);
      pen.lineTo(size * (from + width), 0);
      pen.lineTo(size * (from + width - 0.45), size);
      pen.lineTo(size * (from - 0.45), size);
      pen.fill();
    }
    // Cracks
    pen.strokeStyle = css(look.snow, 0.6);
    pen.lineWidth = 1.5;
    for (const crack of [
      [0, 0.3, 0.12, 0.36, 0.16, 0.5, 0.26, 0.55],
      [0.12, 0.36, 0.24, 0.3],
      [1, 0.62, 0.88, 0.58, 0.82, 0.44, 0.86, 0.32],
      [0.82, 0.44, 0.74, 0.4],
    ]) {
      pen.beginPath();
      for (let i = 0; i < crack.length; i += 2) pen.lineTo(crack[i]! * size, crack[i + 1]! * size);
      pen.stroke();
    }
    // Frosted rim
    pen.strokeStyle = css(look.snow, 0.75);
    pen.lineWidth = 6;
    roundedRect(pen, 0, 0, size);
    pen.stroke();
  });
}

/** Coloured bulbs on a wire along the top edge of the board, glowing in turns. */
export function drawGarland(
  scene: Phaser.Scene,
  board: Board,
  look: SeasonLook,
  still: boolean,
): Phaser.GameObjects.Container {
  const { x, width, cols, cell } = board;
  const top = board.y - 16;
  const bulb = bake(scene, 'season:bulb', 12, 18, (pen) => {
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.ellipse(6, 11, 5.5, 7, 0, 0, Math.PI * 2);
    pen.fill();
  });
  const glow = bake(scene, 'season:glow', 44, 44, (pen) => {
    const fill = pen.createRadialGradient(22, 22, 3, 22, 22, 22);
    fill.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    fill.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 44, 44);
  });
  const sagAt = (px: number) => {
    const t = ((px - x) % cell) / cell;
    return 4 * SAG * t * (1 - t);
  };
  const wire = bake(scene, 'season:wire', width, SAG + 6, (pen) => {
    pen.strokeStyle = css(look.wire);
    pen.lineWidth = 3;
    pen.beginPath();
    for (let i = 0; i <= width; i += 4) pen.lineTo(i, 2 + sagAt(x + i));
    pen.stroke();
  });

  const box = scene.add.container(0, 0, [scene.add.image(x, top - 2, wire).setOrigin(0)]);
  const groups: Phaser.GameObjects.Image[][] = look.lights.map(() => []);
  for (let i = 0; i < cols * BULBS_PER_CELL; i++) {
    const colour = i % look.lights.length;
    const tint = look.lights[colour]!;
    const bx = x + ((i + 0.5) / BULBS_PER_CELL) * cell;
    const by = top + sagAt(bx) + 10;
    // The unlit glass stays visible while the light fades.
    const glass = scene.add.image(bx, by, bulb).setTint(tint);
    const light = scene.add.image(bx, by + 2, glow).setTint(tint);
    const cap = scene.add.rectangle(bx, by - 7, 6, 5, look.wire);
    box.add([light, glass, cap]);
    groups[colour]!.push(light);
  }
  groups.forEach((lights, i) => {
    if (still) return;
    scene.tweens.add({
      targets: lights,
      alpha: 0.1,
      duration: BLINK_MS,
      delay: (i * BLINK_MS) / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  });
  return box;
}
