import Phaser from 'phaser';
import { ItemRenderer } from '../render/ItemRenderer';
import { GAME_WIDTH, INFO_HEIGHT, LAYOUT } from '../render/theme';
import { Button } from '../render/ui/Button';
import { OrderCards } from '../render/ui/OrderCards';
import { Panel } from '../render/ui/Panel';
import { confirmPopup } from '../render/ui/Popup';
import { makeText } from '../render/ui/text';
import { AppScene } from './AppScene';

const MARGIN = 12;
const SELL_WIDTH = 170;

/** The play tab around the board: order cards and the info bar. */
export class UIScene extends AppScene {
  private info!: Phaser.GameObjects.Text;
  private infoWidth = 0;
  private sellButton!: Button;
  private orders!: OrderCards;
  private ordersDirty = true;

  constructor() {
    super('UI');
  }

  create(): void {
    const top = LAYOUT.infoY;
    const middle = top + INFO_HEIGHT / 2;
    new Panel(this, MARGIN, top, GAME_WIDTH - MARGIN * 2, INFO_HEIGHT);
    this.info = makeText(this, MARGIN + 24, middle, '', {
      fontSize: '28px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    const right = GAME_WIDTH - MARGIN - 8;
    this.sellButton = new Button(
      this,
      right - SELL_WIDTH / 2,
      middle,
      SELL_WIDTH,
      56,
      'Sat',
      () => {
        void this.confirmSell();
      },
    );
    this.infoWidth = right - SELL_WIDTH - 16 - (MARGIN + 24);
    this.own(this.ctx.selection.onChange(() => this.refresh()));
    this.refresh();
    this.createOrders();
    this.ordersDirty = true;
    this.own(
      this.ctx.ui.onChange(() => {
        this.input.enabled = !this.ctx.ui.blocked;
      }),
    );
  }

  override update(): void {
    // Core events fire mid-operation; redraw once per frame instead.
    if (!this.ordersDirty) return;
    this.ordersDirty = false;
    this.orders.refresh();
  }

  private createOrders(): void {
    const { game, assets, now } = this.ctx;
    const items = new ItemRenderer(this, game.content, assets);
    this.orders = new OrderCards(
      this,
      game,
      assets,
      items,
      (id) => {
        game.deliverOrder(id, now());
      },
      this.ctx.config.features.map === true,
      (message) => this.ctx.toast(message),
    );
    const dirty = () => {
      this.ordersDirty = true;
    };
    for (const name of [
      'ItemsMerged',
      'ItemSpawned',
      'ItemRemoved',
      'OrderCreated',
      'OrderCompleted',
    ] as const)
      this.listen(name, dirty);
  }

  private refresh(): void {
    const { game, selection, config } = this.ctx;
    this.info.setScale(1);
    const cell = game.cells.find((c) => c.kind !== 'empty' && c.id === selection.id);
    this.sellButton.setVisible(cell?.kind === 'item');
    if (cell?.kind === 'item') {
      this.info.setText(`${this.itemName(cell.chainId, cell.level)} · Seviye ${cell.level}`);
      this.sellButton.setLabel(`Sat (+${game.sellValue(cell.level)})`);
    } else if (cell?.kind === 'generator') {
      const def = game.content.generators.find((g) => g.id === cell.generatorId);
      this.info.setText(`${def?.name ?? '?'} · Üretici`);
    } else {
      this.info.setText(config.hintText);
    }
    this.info.setScale(Math.min(1, this.infoWidth / this.info.width));
  }

  private async confirmSell(): Promise<void> {
    const { game, selection, ui } = this.ctx;
    const found = selection.id === null ? null : game.findItem(selection.id);
    if (!found || ui.blocked) return;
    const { item } = found;
    // Popups live in the shell so they cover the top and tab bars too.
    const ok = await confirmPopup(this.scene.get('Shell'), ui, {
      title: 'Satılsın mı?',
      message: `${this.itemName(item.chainId, item.level)} ${game.sellValue(item.level)} coin karşılığında satılacak.`,
      yes: 'Sat',
    });
    if (ok) game.sellItem(item.id);
  }

  private itemName(chainId: string, level: number): string {
    return this.ctx.game.content.chains.find((c) => c.id === chainId)?.levels[level - 1] ?? '?';
  }
}
