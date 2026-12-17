import { describe, expect, it } from 'vitest';
import { EventBus } from './eventBus';
import { makeGame, testContent, withBonusChain } from './fixtures';
import { Game, orderStars } from './game';
import { mulberry32 } from './rng';
import type { Cell, GameState } from './types';

const E: Cell = { kind: 'empty' };
const item = (id: number, chainId: string, level: number): Cell => ({
  kind: 'item',
  id,
  chainId,
  level,
});

/** Build a game from explicit cells (3x3 board). */
function gameWith(
  cells: Cell[],
  patch: Partial<GameState> = {},
  seed = 1,
  content = testContent(),
) {
  const { game: base, bus, rec } = makeGame(content, seed);
  const state = base.snapshot();
  state.cells = cells.concat(Array(9).fill(E)).slice(0, 9);
  state.nextId = 100;
  Object.assign(state, patch);
  rec.clear();
  return { game: Game.fromState(content, mulberry32(seed), bus, state), bus, rec };
}

describe('move / merge / swap', () => {
  it('moves to an empty cell', () => {
    const { game, rec } = gameWith([item(1, 'a', 1)]);
    expect(game.moveItem(0, 4)).toBe('moved');
    expect(game.cells[0]?.kind).toBe('empty');
    expect(game.cells[4]).toMatchObject({ id: 1 });
    expect(rec.names()).toEqual(['ItemMoved']);
  });

  it('merges same chain + level into level+1 at target', () => {
    const { game, rec } = gameWith([item(1, 'a', 1), item(2, 'a', 1)]);
    expect(game.moveItem(0, 1)).toBe('merged');
    expect(game.cells[0]?.kind).toBe('empty');
    expect(game.cells[1]).toMatchObject({ kind: 'item', chainId: 'a', level: 2 });
    expect(rec.names()).toEqual(['ItemsMerged']);
  });

  it('does not merge at max level (swaps instead)', () => {
    const { game, rec } = gameWith([item(1, 'a', 3), item(2, 'a', 3)]);
    expect(game.moveItem(0, 1)).toBe('swapped');
    expect(game.cells[0]).toMatchObject({ id: 2 });
    expect(game.cells[1]).toMatchObject({ id: 1 });
    expect(rec.count('ItemsMerged')).toBe(0);
  });

  it('swaps different levels and different chains', () => {
    const { game } = gameWith([item(1, 'a', 1), item(2, 'a', 2), item(3, 'b', 1)]);
    expect(game.moveItem(0, 1)).toBe('swapped');
    expect(game.moveItem(1, 2)).toBe('swapped');
  });

  it('moves generators, swaps them with items, never merges them', () => {
    const { game } = gameWith([{ kind: 'generator', id: 1, generatorId: 'ga' }, item(2, 'a', 1)]);
    expect(game.moveItem(0, 5)).toBe('moved');
    expect(game.moveItem(5, 1)).toBe('swapped');
    expect(game.cells[5]).toMatchObject({ kind: 'item' });
  });

  it('ignores invalid moves', () => {
    const { game } = gameWith([item(1, 'a', 1)]);
    expect(game.moveItem(3, 4)).toBe('noop'); // empty source
    expect(game.moveItem(0, 0)).toBe('noop');
    expect(game.moveItem(0, 99)).toBe('noop');
    expect(game.moveItem(-1, 0)).toBe('noop');
  });
});

describe('generators', () => {
  it('spawns into nearest empty cell and spends energy', () => {
    const { game, rec } = makeGame();
    const g = game.cells.findIndex((c) => c.kind === 'generator');
    expect(game.tapGenerator(g, 0)).toBe('spawned');
    expect(game.getEnergy(0)).toBe(9);
    expect(game.cells[1]?.kind).toBe('item'); // right next to (0,0)
    expect(rec.names()).toContain('ItemSpawned');
  });

  it('fails with no_energy and spends nothing', () => {
    const { game, rec } = makeGame();
    game.addEnergy(-10, 0);
    expect(game.tapGenerator(0, 0)).toBe('no_energy');
    expect(rec.count('SpawnFailed')).toBe(1);
    expect(game.cells.filter((c) => c.kind === 'item')).toHaveLength(0);
  });

  it('fails with board_full without spending energy', () => {
    const full: Cell[] = [{ kind: 'generator', id: 1, generatorId: 'ga' }];
    for (let i = 0; i < 8; i++) full.push(item(10 + i, 'b', 1));
    const { game, rec } = gameWith(full);
    const before = game.getEnergy(0);
    expect(game.tapGenerator(0, 0)).toBe('board_full');
    expect(game.getEnergy(0)).toBe(before);
    expect(rec.names()).toEqual(['SpawnFailed']);
  });

  it('rejects taps on non-generators', () => {
    const { game } = gameWith([item(1, 'a', 1)]);
    expect(game.tapGenerator(0, 0)).toBe('invalid');
    expect(game.tapGenerator(5, 0)).toBe('invalid');
  });

  it('respects spawn probabilities (seeded)', () => {
    const content = testContent({
      config: {
        ...testContent().config,
        board: { cols: 30, rows: 30 },
        energy: { max: 100000, regenSeconds: 1 },
        start: { generators: [{ generatorId: 'ga', col: 0, row: 0 }], items: [] },
      },
    });
    const { game } = makeGame(content, 42);
    let l2 = 0;
    const n = 800;
    for (let i = 0; i < n; i++) {
      game.tapGenerator(0, 0);
    }
    for (const c of game.cells) if (c.kind === 'item' && c.level === 2) l2++;
    expect(l2 / n).toBeGreaterThan(0.11);
    expect(l2 / n).toBeLessThan(0.19);
  });

  it('is deterministic for the same seed', () => {
    const run = (seed: number) => {
      const { game } = makeGame(testContent(), seed);
      for (let i = 0; i < 5; i++) game.tapGenerator(0, 0);
      return JSON.stringify(game.snapshot().cells);
    };
    expect(run(7)).toBe(run(7));
  });
});

describe('energy', () => {
  it('regenerates over time, one per interval', () => {
    const { game } = makeGame(testContent(), 1, 0);
    game.addEnergy(-10, 0); // 0 left
    expect(game.getEnergy(119_999)).toBe(0);
    expect(game.getEnergy(120_000)).toBe(1);
    expect(game.getEnergy(120_000 + 3 * 120_000)).toBe(4);
  });

  it('keeps the partial interval when spending mid-regen', () => {
    const { game } = makeGame(testContent(), 1, 0);
    game.addEnergy(-9, 0); // 1 left
    expect(game.getEnergy(60_000)).toBe(1);
    expect(game.nextEnergyInMs(60_000)).toBe(60_000);
  });

  it('fills offline up to max and reports no countdown when full', () => {
    const { game } = makeGame(testContent(), 1, 0);
    game.addEnergy(-10, 0);
    expect(game.getEnergy(10 * 24 * 3600 * 1000)).toBe(10);
    expect(game.nextEnergyInMs(10 * 24 * 3600 * 1000)).toBeNull();
  });

  it('starts the timer when spending from full', () => {
    const { game } = makeGame(testContent(), 1, 0);
    game.tapGenerator(0, 1_000_000); // full until now, spend 1
    expect(game.nextEnergyInMs(1_000_000)).toBe(120_000);
  });

  it('tick emits EnergyChanged only when value changed', () => {
    const { game, rec } = makeGame(testContent(), 1, 0);
    game.addEnergy(-10, 0);
    rec.clear();
    game.tick(1000);
    expect(rec.count('EnergyChanged')).toBe(0);
    game.tick(120_000);
    expect(rec.count('EnergyChanged')).toBe(1);
  });

  it('tolerates the clock moving backwards', () => {
    const { game } = makeGame(testContent(), 1, 1_000_000);
    game.addEnergy(-5, 1_000_000);
    expect(game.getEnergy(0)).toBe(5);
    expect(game.getEnergy(120_000)).toBe(6);
  });

  it('allows purchased energy above max', () => {
    const { game } = makeGame();
    game.addEnergy(50, 0);
    expect(game.getEnergy(0)).toBe(60);
  });
});

describe('orders', () => {
  it('creates the configured number of orders with valid requirements', () => {
    const { game } = makeGame();
    expect(game.orders).toHaveLength(3);
    for (const o of game.orders) {
      expect(o.requirements.length).toBeGreaterThanOrEqual(1);
      expect(o.requirements.length).toBeLessThanOrEqual(3);
      for (const r of o.requirements) expect(r.level).toBe(1); // player level 1 rule
    }
  });

  it('raises requested levels with player level and respects chain max', () => {
    const { game } = gameWith([], { level: 3, orders: [] });
    game.refreshOrders();
    const levels = new Set(game.orders.flatMap((o) => o.requirements.map((r) => r.level)));
    for (const l of levels) expect([1, 2]).toContain(l);
    // chain b has max level 2, so never above
    for (const o of game.orders)
      for (const r of o.requirements) {
        expect(r.level).toBeLessThanOrEqual(game.chainMaxLevel(r.chainId));
      }
  });

  it('asks for each chain as often as its weight says', () => {
    const content = testContent();
    content.orders.chainWeights = { b: 0.25 };
    const { game } = makeGame(content, 3);
    const chains: string[] = [];
    for (let i = 0; i < 400; i++) {
      game.refreshOrders();
      for (const o of game.orders) chains.push(...o.requirements.map((r) => r.chainId));
    }
    const share = chains.filter((id) => id === 'b').length / chains.length;
    expect(share).toBeGreaterThan(0.17); // 0.25 of 1.25
    expect(share).toBeLessThan(0.23);
  });

  it('pays the sum of per-level table values', () => {
    const { game } = makeGame();
    for (const o of game.orders) {
      expect(o.rewardCoins).toBe(
        o.requirements.reduce((s, r) => s + [10, 25, 60][r.level - 1]!, 0),
      );
      expect(o.rewardXp).toBe(o.requirements.reduce((s, r) => s + [5, 12, 30][r.level - 1]!, 0));
    }
  });

  const order = (id: number, reqs: [string, number][]) => ({
    id,
    characterId: 'x',
    requirements: reqs.map(([chainId, level]) => ({ chainId, level })),
    rewardCoins: 30,
    rewardXp: 8,
    rewardStars: 2,
  });

  it('delivers: removes items, pays coin + xp, replaces order', () => {
    const { game, rec } = gameWith([item(1, 'a', 1), item(2, 'b', 2), item(3, 'a', 1)], {
      orders: [
        order(1, [
          ['a', 1],
          ['b', 2],
        ]),
        order(2, [['a', 3]]),
        order(3, [['a', 1]]),
      ],
      nextOrderId: 4,
    });
    expect(game.canDeliver(1)).toBe(true);
    expect(game.canDeliver(2)).toBe(false);
    expect(game.deliverOrder(1, 0)).toBe(true);
    expect(game.coins).toBe(30);
    expect(game.xp).toBe(8);
    expect(game.stars).toBe(2);
    expect(rec.count('StarsChanged')).toBe(1);
    expect(game.cells.filter((c) => c.kind === 'item')).toHaveLength(1);
    expect(game.orders).toHaveLength(3);
    expect(game.orders.find((o) => o.id === 1)).toBeUndefined();
    expect(rec.count('OrderCompleted')).toBe(1);
    expect(rec.count('OrderCreated')).toBe(1);
    expect(rec.count('ItemRemoved')).toBe(2);
  });

  it('refuses delivery when items are missing and changes nothing', () => {
    const { game } = gameWith([item(1, 'a', 1)], {
      orders: [
        order(1, [
          ['a', 1],
          ['a', 1],
        ]),
      ],
    });
    expect(game.deliverOrder(1, 0)).toBe(false);
    expect(game.cells[0]).toMatchObject({ id: 1 });
    expect(game.coins).toBe(0);
  });

  it('needs distinct items for duplicate requirements', () => {
    const { game } = gameWith([item(1, 'a', 1), item(2, 'a', 1)], {
      orders: [
        order(1, [
          ['a', 1],
          ['a', 1],
        ]),
      ],
    });
    expect(game.canDeliver(1)).toBe(true);
  });

  it('reports needed item ids for highlighting', () => {
    const { game } = gameWith([item(1, 'a', 1), item(2, 'a', 2)], {
      orders: [order(1, [['a', 1]])],
    });
    expect([...game.neededItemIds()]).toEqual([1]);
  });
});

describe('order stars', () => {
  const rules = {
    starRules: [
      { minItemLevel: 1, stars: 1 },
      { minItemLevel: 5, stars: 2 },
      { minItemLevel: 7, stars: 3 },
    ],
  };
  const stars = (...levels: number[]) =>
    orderStars(
      rules,
      levels.map((level) => ({ chainId: 'a', level })),
    );

  it('is decided by the highest requested level', () => {
    expect(stars(1)).toBe(1);
    expect(stars(4, 4, 4)).toBe(1);
    expect(stars(1, 5)).toBe(2);
    expect(stars(6, 2)).toBe(2);
    expect(stars(7, 5, 1)).toBe(3);
  });

  it('is set on every new order and a new game starts with none', () => {
    const { game } = makeGame();
    expect(game.stars).toBe(0);
    for (const o of game.orders) expect(o.rewardStars).toBe(1);
  });
});

describe('order characters', () => {
  const three = () => {
    const content = testContent();
    content.orders.characters.push({ id: 'z', name: 'Z' });
    return content;
  };
  const names = (game: Game) => game.orders.map((o) => o.characterId).sort();

  it('never shows the same character on two orders', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { game } = makeGame(three(), seed);
      expect(names(game)).toEqual(['x', 'y', 'z']);
      game.refreshOrders();
      expect(names(game)).toEqual(['x', 'y', 'z']);
      for (const r of game.orders[1]!.requirements) game.addItem(r.chainId, r.level);
      expect(game.deliverOrder(game.orders[1]!.id, 1000)).toBe(true);
      expect(names(game)).toEqual(['x', 'y', 'z']);
    }
  });

  it('repeats only when there are fewer characters than slots', () => {
    const { game } = makeGame(testContent(), 1);
    expect(new Set(names(game))).toEqual(new Set(['x', 'y']));
    expect(game.orders).toHaveLength(3);
  });
});

describe('progression', () => {
  it('levels up, fills energy, emits LevelUp', () => {
    const { game, rec } = makeGame();
    game.addEnergy(-8, 0);
    game.addXp(20, 0);
    expect(game.level).toBe(2);
    expect(game.getEnergy(0)).toBe(10);
    expect(rec.count('LevelUp')).toBe(1);
    expect(rec.count('XpGained')).toBe(1);
  });

  it('can gain several levels at once and stops at max level', () => {
    const { game, rec } = makeGame();
    game.addXp(1000, 0);
    expect(game.level).toBe(3);
    expect(rec.count('LevelUp')).toBe(2);
    expect(game.xpForNextLevel()).toBeNull();
    game.addXp(10, 0);
    expect(game.level).toBe(3);
  });

  it('does not reduce overflowed energy on level up', () => {
    const { game } = makeGame();
    game.addEnergy(50, 0);
    game.addXp(20, 0);
    expect(game.getEnergy(0)).toBe(60);
  });
});

describe('selling and shop', () => {
  it('sells an item for coins by level', () => {
    const { game, rec } = gameWith([item(1, 'a', 2)]);
    expect(game.sellItem(1)).toBe(true);
    expect(game.coins).toBe(3);
    expect(game.cells[0]?.kind).toBe('empty');
    expect(rec.names()).toEqual(['ItemRemoved', 'ItemSold', 'CoinsChanged']);
  });

  it('reuses the last sell value for higher levels and fails for unknown ids / generators', () => {
    const { game } = gameWith([item(1, 'a', 3), { kind: 'generator', id: 2, generatorId: 'ga' }]);
    expect(game.sellValue(7)).toBe(9);
    expect(game.sellItem(99)).toBe(false);
    expect(game.sellItem(2)).toBe(false);
    expect(game.cells[1]?.kind).toBe('generator');
  });

  it('buys energy with coins', () => {
    const { game, rec } = makeGame();
    expect(game.buyShopItem('energy50', 0)).toBe('not_enough_coins');
    expect(game.buyShopItem('nope', 0)).toBe('unknown_item');
    game.addCoins(150);
    expect(game.buyShopItem('energy50', 0)).toBe('ok');
    expect(game.coins).toBe(50);
    expect(game.getEnergy(0)).toBe(60);
    expect(rec.count('ShopPurchased')).toBe(1);
  });
});

describe('final condition', () => {
  it('emits ChainMaxReached once per chain and FinalUnlocked when all chains maxed', () => {
    const { game, rec } = gameWith([
      item(1, 'a', 2),
      item(2, 'a', 2),
      item(3, 'b', 1),
      item(4, 'b', 1),
    ]);
    game.moveItem(0, 1); // a3 (max)
    expect(rec.count('ChainMaxReached')).toBe(1);
    expect(game.finalUnlocked).toBe(false);
    game.moveItem(2, 3); // b2 (max)
    expect(rec.count('ChainMaxReached')).toBe(2);
    expect(rec.count('FinalUnlocked')).toBe(1);
    expect(game.finalUnlocked).toBe(true);
  });

  it('does not re-emit for an already maxed chain', () => {
    const { game, rec } = gameWith([
      item(1, 'a', 2),
      item(2, 'a', 2),
      item(3, 'a', 2),
      item(4, 'a', 2),
    ]);
    game.moveItem(0, 1);
    game.moveItem(2, 3);
    expect(rec.count('ChainMaxReached')).toBe(1);
  });

  it('ignores a bonus chain, whether it is finished or not', () => {
    const pairs = [item(1, 'a', 2), item(2, 'a', 2), item(3, 'b', 1), item(4, 'b', 1)];
    const without = gameWith(pairs, {}, 1, withBonusChain());
    without.game.moveItem(0, 1);
    expect(without.game.finalUnlocked).toBe(false);
    without.game.moveItem(2, 3);
    expect(without.game.finalUnlocked).toBe(true);

    const first = gameWith([...pairs, item(5, 'c', 1), item(6, 'c', 1)], {}, 1, withBonusChain());
    first.game.moveItem(4, 5); // the bonus chain's last level
    expect(first.rec.log.filter((e) => e.name === 'ChainMaxReached').map((e) => e.payload)).toEqual(
      [{ chainId: 'c' }],
    );
    first.game.moveItem(0, 1);
    expect(first.game.finalUnlocked).toBe(false);
    first.game.moveItem(2, 3);
    expect(first.rec.count('FinalUnlocked')).toBe(1);
  });

  it('counts a max-level spawn from debug addItem', () => {
    const { game, rec } = gameWith([]);
    expect(game.addItem('b', 2)).not.toBeNull();
    expect(rec.count('ChainMaxReached')).toBe(1);
  });
});

describe('infrastructure', () => {
  it('a throwing subscriber does not corrupt core state', () => {
    const errors: unknown[] = [];
    const bus = new EventBus((e) => errors.push(e));
    bus.on('ItemMoved', () => {
      throw new Error('boom');
    });
    const { game: base, content } = makeGame();
    const state = base.snapshot();
    state.cells[4] = item(50, 'a', 1);
    const game = Game.fromState(content, mulberry32(1), bus, state);
    expect(game.moveItem(4, 5)).toBe('moved');
    expect(game.cells[5]).toMatchObject({ id: 50 });
    expect(errors).toHaveLength(1);
  });

  it('snapshot is a deep copy and round-trips through fromState', () => {
    const { game, bus, content } = makeGame();
    const snap = game.snapshot();
    snap.coins = 999;
    expect(game.coins).toBe(0);
    const again = Game.fromState(content, mulberry32(1), bus, game.snapshot());
    expect(again.snapshot()).toEqual(game.snapshot());
  });

  it('starts from the configured layout', () => {
    const base = testContent();
    const content = testContent({
      config: {
        ...base.config,
        start: {
          generators: [{ generatorId: 'ga', col: 1, row: 1 }],
          items: [{ chainId: 'b', level: 1, col: 2, row: 2 }],
        },
      },
    });
    const { game } = makeGame(content);
    expect(game.cells[4]?.kind).toBe('generator');
    expect(game.cells[8]).toMatchObject({ kind: 'item', chainId: 'b', level: 1 });
    expect(game.coins).toBe(0);
    expect(game.level).toBe(1);
    expect(game.getEnergy(0)).toBe(10);
  });
});

describe('locked cells', () => {
  // 3x3 board; the middle of the bottom row opens at level 2, the corner at level 3.
  const content = () => {
    const c = testContent();
    c.config.board.lockedCells = [
      { cell: [1, 2], unlockLevel: 2, coinCost: 30 },
      { cell: [2, 2], unlockLevel: 3, coinCost: 70 },
    ];
    return c;
  };

  it('refuses drops and spawns on a locked cell', () => {
    const { game } = makeGame(content());
    for (let i = 0; i < 9; i++) game.addItem('a', 1);
    // 9 cells - 2 generators - 2 locks
    expect(game.cells.filter((c) => c.kind === 'item')).toHaveLength(5);
    expect(game.tapGenerator(0, 0)).toBe('board_full');
    const item = game.cells.findIndex((c) => c.kind === 'item');
    expect(game.moveItem(item, 7)).toBe('noop');
    expect(game.cells[7]).toEqual({ kind: 'empty' });
  });

  it('opens by itself at its level and announces it', () => {
    const { game, rec } = makeGame(content());
    game.addXp(20, 0);
    expect(game.lockAt(7)).toBeNull();
    expect(game.lockAt(8)).not.toBeNull();
    expect(rec.count('CellUnlocked')).toBe(1);
    game.addXp(30, 0);
    expect(game.lockAt(8)).toBeNull();
    expect(rec.count('CellUnlocked')).toBe(2);
  });

  it('can be bought early, once, with enough coins', () => {
    const { game, rec } = makeGame(content());
    expect(game.unlockCell('1_2')).toBe('not_enough_coins');
    game.addCoins(40);
    expect(game.unlockCell('1_2')).toBe('ok');
    expect(game.coins).toBe(10);
    expect(game.lockAt(7)).toBeNull();
    expect(game.unlockCell('1_2')).toBe('not_locked');
    expect(game.unlockCell('0_0')).toBe('not_locked');
    expect(rec.count('CellUnlocked')).toBe(1);
  });

  it('leaves an occupied cell of an older save open', () => {
    const before = makeGame();
    for (let i = 0; i < 9; i++) before.game.addItem('a', 1);
    const loaded = Game.fromState(content(), mulberry32(1), new EventBus(), before.game.snapshot());
    expect(loaded.lockAt(7)).toBeNull();
    expect(loaded.lockAt(8)).toBeNull();
  });
});
