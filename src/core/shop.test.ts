import { describe, expect, it } from 'vitest';
import { makeGame, testContent, withBonusChain } from './fixtures';
import type { Game } from './game';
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
  return withBonusChain(c);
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
    for (let i = 0; i < 4; i++) game.addItem('a', 1); // 1 free cell left
    expect(game.buyShopItem('pack', 0, 'a')).toBe('board_full');
    expect(game.coins).toBe(30);
  });
});

describe('shop: a generator of its own', () => {
  /** Level 2, which opens the lock on cell 7 but not the one on cell 8. */
  function ready() {
    const made = makeGame(content());
    made.game.addXp(20, 0);
    made.game.addCoins(80);
    made.rec.clear();
    return made;
  }
  const made = (game: Game) =>
    game.cells.filter((c) => c.kind === 'generator' && c.generatorId === 'gc');
  const askedFor = (game: Game) => {
    const chains = new Set<string>();
    for (let i = 0; i < 50; i++) {
      game.refreshOrders();
      for (const o of game.orders) for (const r of o.requirements) chains.add(r.chainId);
    }
    return [...chains].sort();
  };

  it('needs its level and its price', () => {
    const { game } = makeGame(content());
    game.addCoins(200);
    expect(game.buyShopItem('fire', 0)).toBe('level_locked');
    game.addXp(20, 0);
    game.addCoins(-151);
    expect(game.buyShopItem('fire', 0)).toBe('not_enough_coins');
    expect(game.coins).toBe(49);
    expect(made(game)).toHaveLength(0);
  });

  it('lands on the bottom row and is sold only once', () => {
    const { game, rec } = ready();
    expect(game.ownsGenerator('gc')).toBe(false);
    expect(game.buyShopItem('fire', 0)).toBe('ok');
    expect(game.cells[7]).toMatchObject({ kind: 'generator', generatorId: 'gc' });
    expect(game.ownsGenerator('gc')).toBe(true);
    expect(game.coins).toBe(30);
    expect(rec.count('GeneratorPlaced')).toBe(1);
    game.addCoins(100);
    expect(game.buyShopItem('fire', 0)).toBe('owned');
    expect(game.coins).toBe(130);
    expect(made(game)).toHaveLength(1);
  });

  it('is not sold, and costs nothing, while every open cell is taken', () => {
    const { game, rec } = ready();
    while (game.addItem('a', 1) !== null);
    rec.clear();
    expect(game.cells[8]).toEqual({ kind: 'empty' }); // free, but locked
    expect(game.buyShopItem('fire', 0)).toBe('board_full');
    expect(game.coins).toBe(80);
    expect(game.ownsGenerator('gc')).toBe(false);
    expect(rec.log).toEqual([]);
    const item = game.cells.find((c) => c.kind === 'item');
    if (item?.kind === 'item') game.sellItem(item.id);
    expect(game.buyShopItem('fire', 0)).toBe('ok');
  });

  it('brings its chain into orders and item packs', () => {
    const { game } = ready();
    expect(askedFor(game)).toEqual(['a', 'b']);
    expect(game.availableChains().map((c) => c.id)).toEqual(['a', 'b']);
    expect(game.buyShopItem('pack', 0, 'c')).toBe('needs_choice');
    expect(game.buyShopItem('fire', 0)).toBe('ok');
    expect(askedFor(game)).toEqual(['a', 'b', 'c']);
    expect(game.buyShopItem('pack', 0, 'c')).toBe('ok');
  });

  it('can be given for free while debugging, also only once', () => {
    const { game } = makeGame(content());
    expect(game.grantGenerator('gc')).toBe('ok');
    expect(game.grantGenerator('gc')).toBe('owned');
    expect(game.shopStatus('fire', 0)).toBe('owned');
    expect(made(game)).toHaveLength(1);
    expect(game.grantGenerator('ga')).toBe('owned'); // the game starts with it
    expect(() => game.grantGenerator('nope')).toThrow(/Unknown generator/);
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
