import type Phaser from 'phaser';
import { backgroundDim, COLORS, seasonLook } from '../theme';
import { MAP_HEIGHT, MAP_WIDTH } from './layout';

/** Veils over a painted background: dark theme, season. Draw it before anything on top. */
export function dimBackground(
  scene: Phaser.Scene,
  x: number,
  y: number,
  height = MAP_HEIGHT,
): void {
  const veil = (color: number, alpha: number) => {
    if (alpha > 0) scene.add.rectangle(x, y, MAP_WIDTH, height, color, alpha).setOrigin(0);
  };
  veil(COLORS.toastBg, backgroundDim());
  const mist = seasonLook()?.mist;
  if (mist) veil(mist.color, mist.alpha);
}
