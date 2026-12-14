import type Phaser from 'phaser';
import { COLORS } from './theme';

/** A ring of dots flying out from a point: decor appearing, locks breaking, cells opening. */
export function burst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  ms: number,
  reach = 120,
  depth = 0,
): void {
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const dot = scene.add.circle(x, y, 9, i % 2 ? COLORS.star : COLORS.accent).setDepth(depth);
    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach * 0.85,
      alpha: 0,
      scale: 0.3,
      duration: ms,
      ease: 'Cubic.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}
