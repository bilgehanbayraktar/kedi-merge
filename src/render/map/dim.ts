import type Phaser from 'phaser';
import { backgroundDim, COLORS } from '../theme';
import { MAP_HEIGHT, MAP_WIDTH } from './layout';

/** Veil over a painted background in the dark theme. Draw it before anything on top. */
export function dimBackground(
  scene: Phaser.Scene,
  x: number,
  y: number,
  height = MAP_HEIGHT,
): void {
  const alpha = backgroundDim();
  if (alpha <= 0) return;
  scene.add.rectangle(x, y, MAP_WIDTH, height, COLORS.toastBg, alpha).setOrigin(0);
}
