import Phaser from 'phaser';
import { COLORS } from '../theme';

/** Rounded panel. Appearance lives here so it can later become a 9-slice sprite. */
export class Panel extends Phaser.GameObjects.Container {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { fill?: number; stroke?: number; radius?: number } = {},
  ) {
    super(scene, x, y);
    const g = scene.add.graphics();
    const r = opts.radius ?? 18;
    g.fillStyle(opts.fill ?? COLORS.panel, 1).fillRoundedRect(0, 0, w, h, r);
    g.lineStyle(3, opts.stroke ?? COLORS.panelStroke, 1).strokeRoundedRect(0, 0, w, h, r);
    this.add(g);
    this.setSize(w, h);
    scene.add.existing(this);
  }
}
