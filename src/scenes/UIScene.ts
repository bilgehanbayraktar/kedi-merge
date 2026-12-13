import Phaser from 'phaser';
import { ItemRenderer } from '../render/ItemRenderer';
import { finalPopup, levelUpPopup, shopPopup } from '../render/ui/dialogs';
import { OrderCards } from '../render/ui/OrderCards';
import { GAME_WIDTH, LAYOUT } from '../render/theme';
import { Button } from '../render/ui/Button';
import { Hud } from '../render/ui/Hud';
import { Panel } from '../render/ui/Panel';
import { confirmPopup } from '../render/ui/Popup';
import { makeText } from '../render/ui/text';
import { Toast } from '../render/ui/Toast';
import { getContext, type AppContext } from './context';

const BAR_HEIGHT = 72;
const MARGIN = 12;
const FINAL_IMAGE = 'final:image';

/** Everything drawn above the board: top bar, info bar, toasts and popups. */
export class UIScene extends Phaser.Scene {
  private ctx!: AppContext;
  private info!: Phaser.GameObjects.Text;
  private infoWidth = 0;
  private sellButton!: Button;
  private hud!: Hud;
  private toast!: Toast;
  private orders!: OrderCards;
  private ordersDirty = true;
  private pendingLevel: number | null = null;
  private pendingFinal = false;

  constructor() {
    super('UI');
  }

  create(): void {
    this.ctx = getContext(this);
    const { config } = this.ctx;
    const top = LAYOUT.infoY;
    const middle = top + BAR_HEIGHT / 2;
    new Panel(this, MARGIN, top, GAME_WIDTH - MARGIN * 2, BAR_HEIGHT);
    this.info = makeText(this, MARGIN + 24, middle, '', {
      fontSize: '28px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    const right = GAME_WIDTH - MARGIN - 8;
    const shopWidth = config.features.shop ? 150 : 0;
    this.sellButton = new Button(this, right - shopWidth - 88, middle, 160, 58, 'Sat', () => {
      void this.confirmSell();
    });
    if (config.features.shop) {
      new Button(this, right - 70, middle, 136, 58, 'Mağaza', () => this.openShop());
    }
    this.infoWidth = right - shopWidth - 176 - (MARGIN + 24);
    this.ctx.selection.onChange(() => this.refresh());
    this.refresh();
    this.createHud();
    this.createOrders();
    this.watchProgress();
  }

  override update(): void {
    // Core events fire mid-operation; redraw and open popups once per frame instead.
    if (this.ordersDirty) {
      this.ordersDirty = false;
      this.orders.refresh();
    }
    if (this.pendingLevel !== null) {
      levelUpPopup(this, this.ctx.ui, this.pendingLevel);
      this.pendingLevel = null;
    }
    if (this.pendingFinal) {
      this.pendingFinal = false;
      this.showFinal();
    }
  }

  private createOrders(): void {
    const { game, bus, assets, now } = this.ctx;
    const items = new ItemRenderer(this, game.content, assets);
    this.orders = new OrderCards(this, game, assets, items, (id) => {
      game.deliverOrder(id, now());
    });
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
      bus.on(name, dirty);
  }

  private watchProgress(): void {
    const { bus, config } = this.ctx;
    if (config.finalImage) {
      this.load.image(FINAL_IMAGE, `${import.meta.env.BASE_URL}${config.finalImage}`);
      this.load.start();
    }
    bus.on('LevelUp', ({ level }) => {
      this.pendingLevel = level;
    });
    bus.on('FinalUnlocked', () => {
      this.pendingFinal = config.features.finalScreen === true;
    });
  }

  private showFinal(): void {
    const { ui, config } = this.ctx;
    const image = this.textures.exists(FINAL_IMAGE) ? FINAL_IMAGE : null;
    finalPopup(this, ui, config.finalMessage, image);
  }

  private openShop(): void {
    const { game, ui, assets, now } = this.ctx;
    if (ui.blocked) return;
    shopPopup(this, ui, assets, game.content.shop, (id) => {
      const result = game.buyShopItem(id, now());
      if (result === 'not_enough_coins') this.toast.show('Yeterli coin yok');
      else if (result === 'ok') this.toast.show('Alındı!');
    });
  }

  private createHud(): void {
    const { game, bus, config, assets, now } = this.ctx;
    this.hud = new Hud(this, assets, game, config.energy.max, now);
    this.toast = new Toast(this);
    const refresh = () => this.hud.refresh();
    bus.on('CoinsChanged', refresh);
    bus.on('EnergyChanged', refresh);
    bus.on('XpGained', refresh);
    bus.on('LevelUp', refresh);
    bus.on('SpawnFailed', ({ reason }) => {
      this.toast.show(reason === 'no_energy' ? 'Enerjin bitti!' : 'Tahta dolu!');
    });
    // Keeps the countdown moving between regen events.
    this.time.addEvent({ delay: 1000, loop: true, callback: refresh });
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
    const ok = await confirmPopup(this, ui, {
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
