import { assetKeys } from '../assets/registry';
import type { PurchaseResult } from '../core/game';
import type { ShopItemDef, ShopTab } from '../core/types';
import { formatWait } from '../render/format';
import { COLORS, GAME_WIDTH } from '../render/theme';
import { Button } from '../render/ui/Button';
import { makeIcon } from '../render/ui/icon';
import { openModal } from '../render/ui/Popup';
import { Panel } from '../render/ui/Panel';
import { makeText } from '../render/ui/text';
import { AppScene } from './AppScene';

const TOP = 116;
const ROW = 142;
const MARGIN = 24;
const TAB_LABEL: Record<ShopTab, string> = {
  energy: 'Enerji',
  resources: 'Kaynaklar',
  board: 'Tahta',
  gift: 'Hediye',
};
const MESSAGE: Partial<Record<PurchaseResult, string>> = {
  ok: 'Alındı!',
  not_enough_coins: 'Yeterli coin yok',
  board_full: 'Tahtada yer yok!',
  limit_reached: 'Bu üreticiden daha fazla alamazsın',
  nothing_locked: 'Bütün hücreler açık',
};

/** The shop tab. With more than one kind of goods on offer it gets its own sub tabs. */
export class ShopScene extends AppScene {
  private tab: ShopTab = 'energy';
  private dirty = true;

  constructor() {
    super('Shop');
  }

  create(): void {
    const { ui } = this.ctx;
    this.dirty = true;
    const redraw = () => {
      this.dirty = true;
    };
    for (const name of ['CoinsChanged', 'LevelUp', 'ShopPurchased', 'CellUnlocked'] as const)
      this.listen(name, redraw);
    this.onScene('wake', redraw);
    // The gift countdown moves on its own.
    this.time.addEvent({ delay: 15_000, loop: true, callback: redraw });
    this.own(
      ui.onChange(() => {
        this.input.enabled = !ui.blocked;
      }),
    );
  }

  override update(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.render();
  }

  private render(): void {
    const { game } = this.ctx;
    this.children.removeAll(true);
    makeText(this, GAME_WIDTH / 2, TOP + 36, 'Mağaza', {
      fontSize: '40px',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const tabs = (Object.keys(TAB_LABEL) as ShopTab[]).filter((t) =>
      game.content.shop.some((s) => s.tab === t),
    );
    if (!tabs.includes(this.tab)) this.tab = tabs[0] ?? 'energy';
    let top = TOP + 96;
    if (tabs.length > 1) {
      const width = (GAME_WIDTH - MARGIN * 2 - 10 * (tabs.length - 1)) / tabs.length;
      tabs.forEach((tab, i) => {
        const x = MARGIN + i * (width + 10) + width / 2;
        const active = tab === this.tab;
        new Button(
          this,
          x,
          top + 8,
          width,
          60,
          TAB_LABEL[tab],
          () => {
            this.tab = tab;
            this.dirty = true;
          },
          active ? { fontSize: 24 } : { fontSize: 24, fill: COLORS.panel, textColor: COLORS.text },
        );
      });
      top += 68;
    }
    game.content.shop
      .filter((s) => s.tab === this.tab)
      .forEach((item, i) => this.row(item, top + i * ROW));
  }

  private row(item: ShopItemDef, y: number): void {
    const { game, now } = this.ctx;
    const width = GAME_WIDTH - MARGIN * 2;
    const middle = y + 62;
    new Panel(this, MARGIN, y, width, 124);
    this.picture(item, MARGIN + 68, middle);
    makeText(this, MARGIN + 132, middle - 20, item.name, {
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    makeText(this, MARGIN + 132, middle + 22, this.describe(item), {
      fontSize: '22px',
      wordWrap: { width: width - 132 - 200 },
    }).setOrigin(0, 0.5);

    const status = game.shopStatus(item.id, now());
    const price = game.shopPrice(item.id);
    let label = `${price} coin`;
    if (status === 'level_locked') label = `Sv ${item.requiresLevel}`;
    else if (status === 'nothing_locked') label = 'Hepsi açık';
    else if (item.type === 'dailyGift')
      label = status === 'ok' ? 'Al' : formatWait(game.giftWaitMs(item.id, now()));
    const disabled = ['level_locked', 'nothing_locked', 'not_ready'].includes(status);
    new Button(this, MARGIN + width - 106, middle, 176, 70, label, () => this.buy(item), {
      fontSize: 24,
      fill: item.type === 'dailyGift' ? COLORS.ready : COLORS.accent,
      onDisabled: () => this.ctx.toast(this.whyNot(item, status)),
    }).setEnabled(!disabled);
  }

  private whyNot(item: ShopItemDef, status: PurchaseResult): string {
    const { game, now } = this.ctx;
    if (status === 'level_locked') return `Seviye ${item.requiresLevel} olunca açılır`;
    if (status === 'not_ready')
      return `Hediye ${formatWait(game.giftWaitMs(item.id, now()))} sonra hazır`;
    return MESSAGE[status] ?? 'Şu an alınamıyor';
  }

  private describe(item: ShopItemDef): string {
    switch (item.type) {
      case 'energy':
        return 'Hemen enerji doldurur.';
      case 'itemPack':
        return `Seçtiğin zincirden ${item.payload.count} eşya.`;
      case 'generator':
        return 'Tahtaya bir tane daha.';
      case 'cellUnlock':
        return 'Sıradaki kilitli hücreyi açar.';
      case 'dailyGift':
        return `${item.payload.energy} enerji ve ${item.payload.coins} coin, bedava.`;
    }
  }

  private picture(item: ShopItemDef, x: number, y: number): void {
    const { assets, game } = this.ctx;
    const sprite =
      item.type === 'itemPack'
        ? assetKeys.item(game.content.chains[0]?.id ?? '', 2)
        : item.type === 'generator'
          ? assetKeys.generator(game.content.generators[0]?.id ?? '')
          : null;
    if (sprite && assets.has(sprite)) {
      this.add.image(x, y, sprite).setDisplaySize(96, 96);
      return;
    }
    const icon =
      item.type === 'energy'
        ? this.isBigPack(item.payload.amount)
          ? 'energy_pack_l'
          : 'energy_pack_s'
        : item.type === 'cellUnlock'
          ? 'key'
          : 'gift';
    makeIcon(this, assets, icon, x, y, 92);
  }

  /** Every pack above the smallest one gets the big sack. */
  private isBigPack(amount: number): boolean {
    return this.ctx.game.content.shop.some((s) => s.type === 'energy' && s.payload.amount < amount);
  }

  private buy(item: ShopItemDef): void {
    const { game, now } = this.ctx;
    const status = game.shopStatus(item.id, now());
    if (status === 'needs_choice') this.choose(item);
    else this.finish(game.buyShopItem(item.id, now()));
  }

  /** Which chain or which generator? */
  private choose(item: ShopItemDef): void {
    const { game, assets, ui, now } = this.ctx;
    const shell = this.scene.get('Shell');
    const options =
      item.type === 'generator'
        ? game.content.generators.map((g) => ({
            id: g.id,
            name: g.name,
            sprite: assetKeys.generator(g.id),
          }))
        : game.content.chains.map((c) => ({
            id: c.id,
            name: c.name,
            sprite: assetKeys.item(c.id, 1),
          }));
    const row = 96;
    const box = openModal(shell, ui, {
      title: item.type === 'generator' ? 'Hangi üretici?' : 'Hangi zincir?',
      height: 210 + options.length * row,
    });
    options.forEach((option, i) => {
      const y = box.top + 140 + i * row;
      const button = new Button(shell, box.cx, y, 440, 82, option.name, () => {
        box.close();
        this.finish(game.buyShopItem(item.id, now(), option.id));
      });
      box.root.add(button);
      if (assets.has(option.sprite))
        box.root.add(shell.add.image(box.cx - 168, y, option.sprite).setDisplaySize(72, 72));
    });
    box.root.add(
      new Button(shell, box.cx, box.top + box.height - 52, 220, 64, 'Vazgeç', box.close, {
        fill: COLORS.disabled,
        textColor: COLORS.text,
      }),
    );
  }

  private finish(result: PurchaseResult): void {
    const message = MESSAGE[result];
    if (message) this.ctx.toast(message);
    this.dirty = true;
  }
}
