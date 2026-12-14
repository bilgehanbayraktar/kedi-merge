import type Phaser from 'phaser';
import { burst } from '../burst';
import { COLORS } from '../theme';

/** The padlock of a location that just opened shakes, splits in two and falls away. */
export function breakLock(scene: Phaser.Scene, x: number, y: number, ms: number): void {
  const halves = [-1, 1].map((side) => {
    const g = scene.add.graphics().setPosition(x, y).setDepth(5);
    const from = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.fillStyle(COLORS.paper, 1)
      .slice(0, 0, 38, from, from + Math.PI)
      .fillPath();
    g.fillStyle(COLORS.ink, 1).fillRect(side < 0 ? -20 : 0, -2, 20, 28);
    g.lineStyle(8, COLORS.ink, 1).beginPath();
    g.arc(0, -6, 13, side < 0 ? Math.PI : Math.PI * 1.5, side < 0 ? Math.PI * 1.5 : Math.PI * 2);
    g.strokePath();
    return { g, side };
  });
  for (const { g, side } of halves) {
    scene.tweens.chain({
      targets: g,
      tweens: [
        { x: x + 7, duration: ms / 8, yoyo: true, repeat: 2 },
        {
          x: x + side * 90,
          y: y + 90,
          angle: side * 70,
          alpha: 0,
          duration: ms,
          ease: 'Quad.easeIn',
        },
      ],
      onComplete: () => g.destroy(),
    });
  }
  scene.time.delayedCall(ms * 0.75, () => burst(scene, x, y, ms, 140, 5));
}
