import Phaser from 'phaser';
import { COLORS, GAME_WIDTH } from '../theme';
import { makeText } from './text';

const Y = 360;
const VISIBLE_MS = 1400;

/** Short non-blocking message. A new one replaces the previous. */
export class Toast {
  private current: Phaser.GameObjects.Container | null = null;

  constructor(private scene: Phaser.Scene) {}

  show(message: string): void {
    this.current?.destroy();
    const text = makeText(this.scene, 0, 0, message, {
      fontSize: '28px',
      fontStyle: 'bold',
      color: COLORS.textLight,
      align: 'center',
      wordWrap: { width: GAME_WIDTH - 100 },
    }).setOrigin(0.5);
    const bg = this.scene.add.graphics();
    const w = text.width + 48;
    const h = Math.max(60, text.height + 24);
    bg.fillStyle(COLORS.toastBg, 0.92).fillRoundedRect(-w / 2, -h / 2, w, h, 30);
    const box = this.scene.add.container(GAME_WIDTH / 2, Y, [bg, text]).setDepth(1100);
    this.current = box;
    this.scene.tweens.add({
      targets: box,
      alpha: 0,
      delay: VISIBLE_MS,
      duration: 250,
      onComplete: () => box.destroy(),
    });
  }
}
