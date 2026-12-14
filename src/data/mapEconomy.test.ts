/**
 * Plays orders on the real core (items are handed over for free) and measures how long each map
 * location takes. Locations are finished one after the other, in map.json order.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../core/eventBus';
import { Game } from '../core/game';
import { mulberry32 } from '../core/rng';
import { loadGameData } from './index';

const { content } = loadGameData();
const { locations, tasks } = content.map;
const SEEDS = 40;
const MAX_ORDERS = 600;

const spawnLevel =
  content.generators[0]!.spawnTable.reduce((s, e) => s + e.weight * 2 ** (e.level - 1), 0) /
  content.generators[0]!.spawnTable.reduce((s, e) => s + e.weight, 0);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const starsOf = (id: string) =>
  sum(tasks.filter((t) => t.locationId === id).map((t) => t.costStars));
const coinsOf = (id: string) =>
  sum(tasks.filter((t) => t.locationId === id).map((t) => t.costCoins));

interface Run {
  /** Per location, in order: orders delivered, coins earned and energy used while working on it. */
  orders: number[];
  coins: number[];
  energy: number[];
  /** Player level when the location's first task could be bought. */
  levelAtStart: number[];
}

function play(seed: number): Run {
  const game = Game.newGame(content, mulberry32(seed), new EventBus(), 0);
  const run: Run = { orders: [], coins: [], energy: [], levelAtStart: [] };
  let needed = 0;
  let stars = 0;
  let delivered = 0;
  for (const location of locations) {
    needed += starsOf(location.id);
    let count = 0;
    let coins = 0;
    let energy = 0;
    run.levelAtStart.push(game.level);
    while (stars < needed) {
      if (++delivered > MAX_ORDERS) throw new Error(`soft lock before finishing ${location.id}`);
      const order = game.orders[0]!;
      for (const r of order.requirements) {
        game.addItem(r.chainId, r.level);
        energy += 2 ** (r.level - 1) / spawnLevel;
      }
      expect(game.deliverOrder(order.id, 0)).toBe(true);
      stars += order.rewardStars;
      coins += order.rewardCoins;
      count++;
    }
    run.orders.push(count);
    run.coins.push(coins);
    run.energy.push(energy);
  }
  return run;
}

const runs = Array.from({ length: SEEDS }, (_, i) => play(i + 1));
const average = (pick: (r: Run) => number[]) =>
  locations.map((_, i) => sum(runs.map((r) => pick(r)[i]!)) / SEEDS);
const orders = average((r) => r.orders);
const coins = average((r) => r.coins);
const energy = average((r) => r.energy);
const levels = average((r) => r.levelAtStart);

describe('map economy', () => {
  it('reports the estimated effort per location', () => {
    console.info(
      locations
        .map(
          (l, i) =>
            `${l.name}: ${starsOf(l.id)} yıldız, ${coinsOf(l.id)} coin | ~${orders[i]!.toFixed(0)} sipariş ` +
            `(${(starsOf(l.id) / orders[i]!).toFixed(2)} yıldız/sipariş), ~${coins[i]!.toFixed(0)} coin kazanç, ` +
            `~${energy[i]!.toFixed(0)} enerji, başlarken Sv ${levels[i]!.toFixed(1)}`,
        )
        .join('\n'),
    );
  });

  it('finishes the first location in about 20-25 orders', () => {
    expect(orders[0]).toBeGreaterThanOrEqual(20);
    expect(orders[0]).toBeLessThanOrEqual(25);
  });

  it('makes every later location about half again as long as the first', () => {
    for (let i = 1; i < locations.length; i++) {
      const ratio = orders[i]! / orders[0]!;
      expect(ratio, locations[i]!.id).toBeGreaterThanOrEqual(1.3);
      expect(ratio, locations[i]!.id).toBeLessThanOrEqual(1.7);
    }
  });

  it('never leaves a task out of reach', () => {
    // Orders never run out and each pays stars and coins, whatever it asks for.
    expect(content.orders.starRules.every((r) => r.stars > 0)).toBe(true);
    expect(content.orders.coinByLevel.every((c) => c > 0)).toBe(true);
  });

  it('keeps the coin price of tasks a small share of what is earned meanwhile', () => {
    locations.forEach((l, i) => {
      expect(coinsOf(l.id) / coins[i]!, l.id).toBeLessThan(0.35);
    });
  });

  it('opens each location before the one before it is finished', () => {
    for (let i = 1; i < locations.length; i++)
      expect(levels[i], locations[i]!.id).toBeGreaterThanOrEqual(locations[i]!.unlockLevel);
  });
});
