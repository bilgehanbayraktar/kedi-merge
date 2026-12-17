import Phaser from 'phaser';
import { COLORS, darken } from '../theme';
import { RADIUS } from './Panel';
import { makeText } from './text';

export interface ButtonOptions {
  /** A tap on the disabled button, to say why it is disabled. */
  onDisabled?: () => void;
  fill?: number;
  textColor?: string;
  fontSize?: number;
}

/** Centered at (x, y). Fires `onClick` on release inside the button. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private enabled = true;
  /** Only a press that started on this button counts, so a drag released over it does nothing. */
  private pressed = false;
  private readonly boxW: number;
  private readonly boxH: number;
  private fill: number;
  private readonly textColor: string;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    private onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    super(scene, x, y);
    this.boxW = w;
    this.boxH = h;
    this.fill = opts.fill ?? COLORS.accent;
    this.textColor = opts.textColor ?? COLORS.textLight;
    this.bg = scene.add.graphics();
    this.label = makeText(scene, 0, 0, text, {
      fontSize: `${opts.fontSize ?? 26}px`,
      fontStyle: 'bold',
      color: this.textColor,
    }).setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => {
      if (!this.enabled && !opts.onDisabled) return;
      this.pressed = true;
      if (this.enabled) this.setScale(0.95);
    });
    this.on('pointerout', () => {
      this.pressed = false;
      this.setScale(1);
    });
    this.on('pointerup', () => {
      const pressed = this.pressed;
      this.pressed = false;
      this.setScale(1);
      if (!pressed) return;
      if (this.enabled) this.onClick();
      else opts.onDisabled?.();
    });
    this.redraw();
    scene.add.existing(this);
  }

  setLabel(text: string): this {
    this.label.setText(text);
    return this;
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.redraw();
    return this;
  }

  private redraw(): void {
    const { boxW: w, boxH: h } = this;
    const fill = this.enabled ? this.fill : COLORS.disabled;
    const r = Math.min(RADIUS, h / 2);
    this.label.setColor(this.enabled ? this.textColor : COLORS.disabledText);
    this.bg.clear();
    // A darker lip under the face makes it read as pressable.
    this.bg.fillStyle(darken(fill, 0.8), 1).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, r);
    this.bg.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
  }
}
