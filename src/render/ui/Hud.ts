import type Phaser from 'phaser';
import type { AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import { Button } from './Button';
import { formatCountdown, xpProgress } from '../format';
import { COLORS, LAYOUT } from '../theme';
import { makeIcon } from './icon';
import { Panel } from './Panel';
import { makeText } from './text';

const HEIGHT = 76;
const BAR = { x: 462, w: 160 };

/** Top bar: coins, energy with countdown, level and XP. Reads core state on every refresh. */
export class Hud {
  private coins: Phaser.GameObjects.Text;
  private stars: Phaser.GameObjects.Text | null = null;
  private starIcon: Phaser.GameObjects.Container | null = null;
  /** Where flying stars land. */
  readonly starTarget = { x: 36, y: LAYOUT.hudY + HEIGHT / 2 + 18 };
  private energy: Phaser.GameObjects.Text;
  private countdown: Phaser.GameObjects.Text;
  private level: Phaser.GameObjects.Text;
  private xpText: Phaser.GameObjects.Text;
  private xpBar: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    assets: AssetRegistry,
    private game: Game,
    private energyMax: number,
    private now: () => number,
    onSettings: () => void,
    showStars = false,
  ) {
    const top = LAYOUT.hudY;
    const mid = top + HEIGHT / 2;
    const bold = (size: number) => ({ fontSize: `${size}px`, fontStyle: 'bold' });

    new Panel(scene, 12, top, 150, HEIGHT);
    // With stars on, coins and stars share the first panel as two rows.
    const coinY = showStars ? mid - 18 : mid;
    const size = showStars ? 34 : 48;
    makeIcon(scene, assets, 'coin', showStars ? 36 : 44, coinY, size);
    this.coins = makeText(scene, showStars ? 60 : 76, coinY, '', bold(showStars ? 26 : 30));
    this.coins.setOrigin(0, 0.5);
    if (showStars) {
      this.starIcon = makeIcon(scene, assets, 'star', 36, mid + 18, size);
      this.stars = makeText(scene, 60, mid + 18, '', bold(26)).setOrigin(0, 0.5);
    }

    new Panel(scene, 172, top, 210, HEIGHT);
    makeIcon(scene, assets, 'energy', 204, mid, 48);
    this.energy = makeText(scene, 238, mid - 12, '', bold(30)).setOrigin(0, 0.5);
    this.countdown = makeText(scene, 238, mid + 20, '', { fontSize: '20px' }).setOrigin(0, 0.5);

    new Panel(scene, 392, top, 240, HEIGHT);
    makeIcon(scene, assets, 'xp', 428, mid, 52);
    this.level = makeText(scene, BAR.x, mid - 14, '', bold(28)).setOrigin(0, 0.5);
    this.xpText = makeText(scene, BAR.x + BAR.w, mid - 12, '', { fontSize: '20px' }).setOrigin(
      1,
      0.5,
    );
    this.xpBar = scene.add.graphics();

    new Button(scene, 675, mid, 66, HEIGHT, '⚙', onSettings, { fontSize: 38 });

    this.refresh();
  }

  /** A little hop when a star arrives. */
  bumpStars(): void {
    const icon = this.starIcon;
    if (!icon) return;
    icon.scene.tweens.killTweensOf(icon);
    icon.setScale(1.45);
    icon.scene.tweens.add({ targets: icon, scale: 1, duration: 180, ease: 'Back.easeOut' });
  }

  refresh(): void {
    const { game } = this;
    this.coins.setText(String(game.coins));
    this.stars?.setText(String(game.stars));

    const now = this.now();
    this.energy.setText(`${game.getEnergy(now)}/${this.energyMax}`);
    const next = game.nextEnergyInMs(now);
    this.countdown.setText(next === null ? 'Dolu' : `+1: ${formatCountdown(next)}`);

    const thresholds = game.content.config.xpThresholds;
    const xp = xpProgress(game.xp, game.level, thresholds);
    this.level.setText(`Sv ${game.level}`);
    this.xpText.setText(xp.label);
    const y = LAYOUT.hudY + HEIGHT - 26;
    this.xpBar.clear();
    this.xpBar.fillStyle(COLORS.boardBg, 1).fillRoundedRect(BAR.x, y, BAR.w, 14, 7);
    if (xp.ratio > 0)
      this.xpBar
        .fillStyle(COLORS.accent, 1)
        .fillRoundedRect(BAR.x, y, Math.max(14, BAR.w * xp.ratio), 14, 7);
  }
}
