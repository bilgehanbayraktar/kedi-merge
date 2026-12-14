import Phaser from 'phaser';
import { GAME_WIDTH } from '../render/theme';
import { Button } from '../render/ui/Button';
import { makeIcon } from '../render/ui/icon';
import { Panel } from '../render/ui/Panel';
import { makeText } from '../render/ui/text';
import { getContext, type AppContext } from './context';

const TOP = 116;
const ROW = 128;
const MARGIN = 24;

/** The shop tab. */
export class ShopScene extends Phaser.Scene {
  private ctx!: AppContext;

  constructor() {
    super('Shop');
  }

  create(): void {
    this.ctx = getContext(this);
    const { game, assets, ui } = this.ctx;
    makeText(this, GAME_WIDTH / 2, TOP + 36, 'Mağaza', {
      fontSize: '40px',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const width = GAME_WIDTH - MARGIN * 2;
    game.content.shop.forEach((item, i) => {
      const y = TOP + 96 + i * ROW;
      const middle = y + 54;
      new Panel(this, MARGIN, y, width, 108);
      makeIcon(this, assets, 'energy_pack_s', MARGIN + 64, middle, 72);
      makeText(this, MARGIN + 124, middle, item.name, {
        fontSize: '30px',
        fontStyle: 'bold',
      }).setOrigin(0, 0.5);
      new Button(this, MARGIN + width - 108, middle, 172, 66, `${item.cost} coin`, () =>
        this.buy(item.id),
      );
    });

    ui.onChange(() => {
      this.input.enabled = !ui.blocked;
    });
  }

  private buy(id: string): void {
    const { game, now, toast } = this.ctx;
    const result = game.buyShopItem(id, now());
    if (result === 'not_enough_coins') toast('Yeterli coin yok');
    else if (result === 'ok') toast('Alındı!');
  }
}
