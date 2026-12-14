import type Phaser from 'phaser';
import type { AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import type { Order } from '../../core/types';
import type { ItemRenderer } from '../ItemRenderer';
import { COLORS, ENTITY_SIZE, GAME_WIDTH, LAYOUT } from '../theme';
import { Button } from './Button';
import { makeIcon, makePortrait } from './icon';
import { Panel } from './Panel';
import { makeText } from './text';

const MARGIN = 12;
const GAP = 10;
const HEIGHT = 246;
const ICON = 56;
const PORTRAIT = 76;

/** The open orders. Rebuilt only when what they show actually changes. */
export class OrderCards {
  private cards: Phaser.GameObjects.Container[] = [];
  private signature = '';

  constructor(
    private scene: Phaser.Scene,
    private game: Game,
    private assets: AssetRegistry,
    private items: ItemRenderer,
    private onDeliver: (orderId: number) => void,
    private showStars = false,
    private warn: (message: string) => void = () => {},
  ) {}

  refresh(): void {
    const states = this.game.orders.map((order) => ({ order, have: this.owned(order) }));
    const signature = states.map((s) => `${s.order.id}:${s.have.join('')}`).join('|');
    if (signature === this.signature) return;
    this.signature = signature;
    for (const c of this.cards) c.destroy();
    const width = (GAME_WIDTH - MARGIN * 2 - GAP * (states.length - 1)) / states.length;
    this.cards = states.map((s, i) =>
      this.build(s.order, s.have, MARGIN + i * (width + GAP), width),
    );
  }

  private missingNames(order: Order, have: number[]): string[] {
    return order.requirements
      .filter((_, i) => !have[i])
      .map(
        (req) =>
          this.game.content.chains.find((c) => c.id === req.chainId)?.levels[req.level - 1] ?? '?',
      );
  }

  /** Per requirement: is there a board item (not already counted) that satisfies it? */
  private owned(order: Order): number[] {
    const used = new Set<number>();
    return order.requirements.map((req) => {
      const idx = this.game.cells.findIndex(
        (c, i) =>
          !used.has(i) && c.kind === 'item' && c.chainId === req.chainId && c.level === req.level,
      );
      if (idx < 0) return 0;
      used.add(idx);
      return 1;
    });
  }

  private build(order: Order, have: number[], x: number, w: number): Phaser.GameObjects.Container {
    const { scene } = this;
    const top = LAYOUT.ordersY;
    const cx = x + w / 2;
    const ready = have.every(Boolean);
    const card = scene.add.container(0, 0);
    card.add(
      new Panel(scene, x, top, w, HEIGHT, { stroke: ready ? COLORS.ready : COLORS.panelStroke }),
    );

    const name =
      this.game.content.orders.characters.find((c) => c.id === order.characterId)?.name ?? '?';
    card.add(makePortrait(scene, this.assets, order.characterId, name, cx, top + 44, PORTRAIT));
    card.add(
      makeText(scene, cx, top + 96, name, { fontSize: '22px', fontStyle: 'bold' }).setOrigin(0.5),
    );

    const step = Math.min(ICON + 6, (w - 12) / order.requirements.length);
    order.requirements.forEach((req, i) => {
      const ix = cx + (i - (order.requirements.length - 1) / 2) * step;
      const art = this.items.itemArt(req.chainId, req.level);
      art.setPosition(ix, top + 138).setScale(ICON / ENTITY_SIZE);
      card.add(art);
      if (have[i]) {
        card.add(scene.add.circle(ix + 22, top + 154, 12, COLORS.ready));
        card.add(
          makeText(scene, ix + 22, top + 154, '✓', {
            fontSize: '18px',
            fontStyle: 'bold',
            color: COLORS.textLight,
          }).setOrigin(0.5),
        );
      }
    });

    const fontSize = this.showStars ? '20px' : '22px';
    const reward = (icon: string, value: number, at: number) => {
      card.add(makeIcon(scene, this.assets, icon, at, top + 180, this.showStars ? 28 : 30));
      card.add(
        makeText(scene, at + (this.showStars ? 17 : 20), top + 180, String(value), {
          fontSize,
          fontStyle: 'bold',
        }).setOrigin(0, 0.5),
      );
    };
    if (this.showStars) {
      reward('coin', order.rewardCoins, cx - 88);
      reward('xp', order.rewardXp, cx - 18);
      reward('star', order.rewardStars, cx + 56);
    } else {
      reward('coin', order.rewardCoins, cx - 62);
      reward('xp', order.rewardXp, cx + 22);
    }

    const button = new Button(
      scene,
      cx,
      top + HEIGHT - 28,
      w - 30,
      46,
      'Teslim Et',
      () => this.onDeliver(order.id),
      {
        fontSize: 24,
        fill: COLORS.ready,
        onDisabled: () => this.warn(`Eksik: ${this.missingNames(order, have).join(', ')}`),
      },
    ).setEnabled(ready);
    card.add(button);
    return card;
  }
}
