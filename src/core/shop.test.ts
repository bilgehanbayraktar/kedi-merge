import { describe, expect, it } from 'vitest';
import { makeGame, testContent } from './fixtures';
import type { GameContent, ShopItemDef } from './types';

const HOUR = 3_600_000;
const base = { requiresLevel: 1 } as const;

function content(): GameContent {
  const c = testContent();
  const shop: ShopItemDef[] = [
    {
      ...base,
      id: 'pack',
      name: 'Pack',
      tab: 'resources',
      type: 'itemPack',
      price: 30,
      payload: { count: 3, levels: [{ level: 1, weight: 1 }] },
    },
    {
      ...base,
      id: 'gen',
      name: 'Gen',
      tab: 'resources',
      type: 'generator',
      price: 50,
      requiresLevel: 2,
      payload: { maxPerKind: 2 },
    },
    {
      ...base,
      id: 'cell',
      name: 'Cell',
      tab: 'board',
      type: 'cellUnlock',
      price: 0,
      payload: {},
    },
    {
      ...base,
      id: 'gift',
      name: 'Gift',
      tab: 'gift',
      type: 'dailyGift',
      price: 0,
      payload: { energy: 3, coins: 5, cooldownHours: 20 },
    },
  ];
  c.shop = shop;
  c.config.board.lockedCells = [
    { cell: [2, 2], unlockLevel: 3, coinCost: 70 },
    { cell: [1, 2], unlockLevel: 2, coinCost: 40 },
  ];
  return c;
}

describe('shop: item pack', () => {
  it('asks for a chain, then drops the items on the board', () => {
    const { game, rec } = makeGame(content());
    expect(game.buyShopItem('pack', 0)).toBe('not_enough_coins');
    game.addCoins(30);
    expect(game.buyShopItem('pack', 0)).toBe('needs_choice');
    rec.clear();
    expect(game.buyShopItem('pack', 0, 'b')).toBe('ok');
    expect(game.coins).toBe(0);
    expect(game.cells.filter((c) => c.kind === 'item' && c.chainId === 'b')).toHaveLength(3);
    expect(rec.count('ItemSpawned')).toBe(3);
    expect(rec.count('ShopPurchased')).toBe(1);
  });

  it('sells nothing when the items would not fit', () => {
    const { game } = makeGame(content());
    game.addCoins(30);
    for (let i = 0; i < 4; i++) game.addItem('a', 1); // 2 free cells left
    expect(game.buyShopItem('pack', 0, 'a')).toBe('board_full');
    expect(game.coins).toBe(30);
  });
});

describe('shop: extra generator', () => {
  it('needs its level, places one generator and stops at the limit', () => {
    const { game, rec } = makeGame(content());
    game.addCoins(200);
    expect(game.buyShopItem('gen', 0, 'ga')).toBe('level_locked');
    game.addXp(20, 0);
    expect(game.buyShopItem('gen', 0, 'ga')).toBe('ok');
    expect(game.generatorCount('ga')).toBe(2);
    expect(rec.count('GeneratorPlaced')).toBe(1);
    expect(game.buyShopItem('gen', 0, 'ga')).toBe('limit_reached');
    expect(game.coins).toBe(150);
  });
});

describe('shop: cell', () => {
  it('opens the locks in level order at their own price, then has nothing to sell', () => {
    const { game } = makeGame(content());
    game.addCoins(110);
    expect(game.shopPrice('cell')).toBe(40);
    expect(game.buyShopItem('cell', 0)).toBe('ok');
    expect(game.lockAt(7)).toBeNull();
    expect(game.shopPrice('cell')).toBe(70);
    expect(game.buyShopItem('cell', 0)).toBe('ok');
    expect(game.coins).toBe(0);
    expect(game.buyShopItem('cell', 0)).toBe('nothing_locked');
  });
});

describe('shop: daily gift', () => {
  it('gives energy and coins, then waits 20 hours', () => {
    const { game } = makeGame(content());
    expect(game.buyShopItem('gift', HOUR)).toBe('ok');
    expect(game.coins).toBe(5);
    expect(game.getEnergy(HOUR)).toBe(13);
    expect(game.buyShopItem('gift', 2 * HOUR)).toBe('not_ready');
    expect(game.giftWaitMs('gift', 2 * HOUR)).toBe(19 * HOUR);
    expect(game.buyShopItem('gift', 21 * HOUR)).toBe('ok');
    expect(game.coins).toBe(10);
  });

  it('never waits longer than one cooldown when the clock goes backwards', () => {
    const { game } = makeGame(content());
    game.buyShopItem('gift', 100 * HOUR);
    expect(game.giftWaitMs('gift', 0)).toBe(20 * HOUR);
  });
});
