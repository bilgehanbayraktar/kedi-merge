import type Phaser from 'phaser';
import type { AssetRegistry } from '../../assets/registry';
import type { Nav, Tab } from '../nav';
import { COLORS, GAME_WIDTH, LAYOUT, TAB_HEIGHT } from '../theme';
import { makeIcon } from './icon';
import { makeText } from './text';

const LOOK: Record<Tab, { label: string; icon: string }> = {
  play: { label: 'Oyun', icon: 'tab_oyun' },
  map: { label: 'Harita', icon: 'tab_harita' },
  shop: { label: 'Mağaza', icon: 'gift' },
};

/** Bottom navigation. The active tab is highlighted; a red dot marks something to collect. */
export class TabBar {
  private highlight: Phaser.GameObjects.Graphics;
  private badges = new Map<Tab, Phaser.GameObjects.Arc>();
  private readonly width: number;

  constructor(
    scene: Phaser.Scene,
    assets: AssetRegistry,
    private nav: Nav,
  ) {
    const top = LAYOUT.tabY;
    this.width = GAME_WIDTH / nav.tabs.length;

    const bg = scene.add.graphics();
    bg.fillStyle(COLORS.panel, 1).fillRect(0, top, GAME_WIDTH, TAB_HEIGHT);
    bg.lineStyle(3, COLORS.panelStroke, 1).lineBetween(0, top, GAME_WIDTH, top);
    this.highlight = scene.add.graphics();

    nav.tabs.forEach((tab, i) => {
      const cx = this.width * (i + 0.5);
      makeIcon(scene, assets, LOOK[tab].icon, cx, top + 36, 48);
      makeText(scene, cx, top + 76, LOOK[tab].label, {
        fontSize: '22px',
        fontStyle: 'bold',
      }).setOrigin(0.5);
      const badge = scene.add.circle(cx + 30, top + 18, 11, COLORS.badge).setVisible(false);
      badge.setStrokeStyle(3, COLORS.panel);
      this.badges.set(tab, badge);
      scene.add
        .zone(cx, top + TAB_HEIGHT / 2, this.width, TAB_HEIGHT)
        .setInteractive()
        .on('pointerup', () => nav.go(tab));
    });
    nav.onChange(() => this.draw());
    this.draw();
  }

  setBadge(tab: Tab, on: boolean): void {
    this.badges.get(tab)?.setVisible(on);
  }

  private draw(): void {
    const x = this.width * this.nav.tabs.indexOf(this.nav.tab);
    this.highlight.clear();
    this.highlight
      .fillStyle(COLORS.tabActive, 1)
      .fillRoundedRect(x + 10, LAYOUT.tabY + 6, this.width - 20, TAB_HEIGHT - 12, 22);
  }
}
