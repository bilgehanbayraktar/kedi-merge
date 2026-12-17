/**
 * Plays orders on the real core (items are handed over for free) and buys the map's tasks in
 * map.json order, as soon as stars, coins and player level allow. Measures how long each location
 * takes and when the fireplace can be afforded.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../core/eventBus';
import { Game } from '../core/game';
import { mulberry32 } from '../core/rng';
import { loadGameData } from './index';

const { content } = loadGameData();
const { locations, tasks } = content.map;
const SEEDS = 60;
const MAX_ORDERS = 600;
/** Orders per location that the star rewards are tuned for, and how far off they may be. */
const TARGET: Record<string, number> = { ev: 14, kafe: 20, bar: 20, balkon: 21 };
const TOLERANCE = 0.15;

const spawnLevel =
  content.generators[0]!.spawnTable.reduce((s, e) => s + e.weight * 2 ** (e.level - 1), 0) /
  content.generators[0]!.spawnTable.reduce((s, e) => s + e.weight, 0);
const fireplace = content.shop.find((s) => s.type === 'generator')!;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => sum(values) / values.length;
const tasksOf = (id: string) => tasks.filter((t) => t.locationId === id);
const starsOf = (id: string) => sum(tasksOf(id).map((t) => t.costStars));
const coinsOf = (id: string) => sum(tasksOf(id).map((t) => t.costCoins));

interface Run {
  /** Per location, in order: orders delivered, coins earned and energy used while working on it. */
  orders: number[];
  coins: number[];
  energy: number[];
  /** Player level when work on the location began. */
  levelAtStart: number[];
  /** Coins in hand after the location's last task, not counting its reward. */
  spare: number[];
  /** Orders delivered while the stars for the next task were there, but not the coins or level. */
  waitedForCoins: number;
  waitedForLevel: number;
  /** Coins in hand when the fireplace came on sale, and how much later it was bought. */
  fireplace: { coinsAtUnlock: number; ordersLater: number; level: number } | null;
}

/** With `buyFireplace` the first daily gift is claimed and spare coins go to the fireplace. */
function play(seed: number, buyFireplace = false): Run {
  const game = Game.newGame(content, mulberry32(seed), new EventBus(), 0);
  const run: Run = {
    orders: [],
    coins: [],
    energy: [],
    levelAtStart: [],
    spare: [],
    waitedForCoins: 0,
    waitedForLevel: 0,
    fireplace: null,
  };
  if (buyFireplace) game.buyShopItem('daily_gift', 0);
  let delivered = 0;
  let onSale: { coins: number; orders: number } | null = null;

  const deliver = (i: number) => {
    if (++delivered > MAX_ORDERS) throw new Error(`soft lock in ${locations[i]!.id}`);
    const order = game.orders[0]!;
    for (const r of order.requirements) {
      game.addItem(r.chainId, r.level);
      run.energy[i]! += 2 ** (r.level - 1) / spawnLevel;
    }
    expect(game.deliverOrder(order.id, 0)).toBe(true);
    run.orders[i]!++;
    run.coins[i]! += order.rewardCoins;
  };
  const tryFireplace = () => {
    if (!buyFireplace || run.fireplace) return;
    if (!onSale && game.level >= fireplace.requiresLevel)
      onSale = { coins: game.coins, orders: delivered };
    if (onSale && game.buyShopItem(fireplace.id, 0) === 'ok')
      run.fireplace = {
        coinsAtUnlock: onSale.coins,
        ordersLater: delivered - onSale.orders,
        level: game.level,
      };
  };

  locations.forEach((location, i) => {
    for (const list of [run.orders, run.coins, run.energy]) list.push(0);
    run.levelAtStart.push(game.level);
    for (const task of tasksOf(location.id)) {
      for (;;) {
        const status = game.completeTask(task.id, 0);
        if (status === 'ok') break;
        tryFireplace();
        if (game.stars >= task.costStars) {
          if (status === 'locked') run.waitedForLevel++;
          else run.waitedForCoins++;
        }
        deliver(i);
      }
    }
    run.spare.push(game.coins - location.reward.coins);
  });
  return run;
}

const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
const runs = seeds.map((seed) => play(seed));
const average = (pick: (r: Run) => number[]) =>
  locations.map((_, i) => mean(runs.map((r) => pick(r)[i]!)));
const orders = average((r) => r.orders);
const coins = average((r) => r.coins);
const energy = average((r) => r.energy);
const levels = average((r) => r.levelAtStart);
const spare = average((r) => r.spare);

describe('map economy', () => {
  it('reports the estimated effort per location', () => {
    console.info(
      locations
        .map(
          (l, i) =>
            `${l.name}: ${starsOf(l.id)} yıldız, ${coinsOf(l.id)} coin | ~${orders[i]!.toFixed(1)} sipariş ` +
            `(${(starsOf(l.id) / orders[i]!).toFixed(2)} yıldız/sipariş), ~${coins[i]!.toFixed(0)} coin kazanç, ` +
            `sonunda elde ~${spare[i]!.toFixed(0)}, ~${energy[i]!.toFixed(0)} enerji, başlarken Sv ${levels[i]!.toFixed(1)}`,
        )
        .join('\n'),
    );
  });

  it('finishes every location in about its target number of orders', () => {
    locations.forEach((l, i) => {
      const target = TARGET[l.id]!;
      expect(orders[i]! / target, l.id).toBeGreaterThanOrEqual(1 - TOLERANCE);
      expect(orders[i]! / target, l.id).toBeLessThanOrEqual(1 + TOLERANCE);
    });
  });

  it('never leaves a task out of reach', () => {
    // Orders never run out and each pays stars and coins, whatever it asks for.
    expect(content.orders.starRules.every((r) => r.stars > 0)).toBe(true);
    expect(content.orders.coinByLevel.every((c) => c > 0)).toBe(true);
  });

  it('does not pay fewer stars for a harder order', () => {
    const byLevel = [...content.orders.starRules].sort((a, b) => a.minItemLevel - b.minItemLevel);
    for (let i = 1; i < byLevel.length; i++)
      expect(byLevel[i]!.stars).toBeGreaterThan(byLevel[i - 1]!.stars);
  });

  it('lets stars set the pace: coins are never short and some are left for the shop', () => {
    locations.forEach((l, i) => {
      expect(spare[i]! / coinsOf(l.id), l.id).toBeGreaterThan(0.25);
    });
    expect(mean(runs.map((r) => r.waitedForCoins))).toBeLessThan(0.5);
  });

  it('opens each location before the one before it is finished', () => {
    for (let i = 1; i < locations.length; i++)
      expect(levels[i], locations[i]!.id).toBeGreaterThanOrEqual(locations[i]!.unlockLevel);
    expect(mean(runs.map((r) => r.waitedForLevel))).toBeLessThan(0.5);
  });
});

describe('fireplace price', () => {
  const withFire = seeds.map((seed) => play(seed, true));
  const bought = withFire.map((r) => r.fireplace);

  it('is something to save for, but not for long', () => {
    expect(bought.every((b) => b !== null)).toBe(true);
    const inHand = mean(bought.map((b) => b!.coinsAtUnlock));
    const later = mean(bought.map((b) => b!.ordersLater));
    const level = mean(bought.map((b) => b!.level));
    console.info(
      `Şömine: ${fireplace.price} coin | Sv ${fireplace.requiresLevel} olunca elde ~${inHand.toFixed(0)} coin, ` +
        `~${later.toFixed(1)} sipariş sonra alınıyor (Sv ${level.toFixed(1)})`,
    );
    expect(inHand).toBeLessThan(fireplace.price * 0.6);
    expect(later).toBeGreaterThanOrEqual(6);
    expect(later).toBeLessThanOrEqual(16);
  });

  it('does not hold the map up', () => {
    const through = (r: Run) => r.orders[0]! + r.orders[1]!;
    const delay = mean(withFire.map(through)) - mean(runs.map(through));
    expect(delay).toBeLessThan(2);
  });
});
