import { describe, expect, it } from 'vitest';
import { loadGameData, rawContent } from './index';
import { validateContent, type RawContent } from './schema';

// Everything the shop can ever sell, whatever is switched on today.
const all = JSON.parse(JSON.stringify(rawContent)) as RawContent;
for (const flag of ['shopV2', 'lockedCells', 'dailyReward'])
  (all.config as { features: Record<string, boolean> }).features[flag] = true;
const { content } = validateContent(all);
const maxLevel = Math.max(...content.chains.map((c) => c.levels.length));
const levels = Array.from({ length: maxLevel }, (_, i) => i + 1);
/** Energy cost of a level-L item grows as 2^(L-1) (two of the previous level merge). */
const energyCost = (level: number) => 2 ** (level - 1);

describe('economy', () => {
  const rates = content.shop.flatMap((s) =>
    s.type === 'energy' ? [s.price / s.payload.amount] : [],
  ); // coins per energy
  const cheapest = Math.min(...rates);
  const offer = <T extends string>(type: T) => content.shop.filter((s) => s.type === type);

  it('keeps the generous energy pack, and no pack is cheaper per energy than it', () => {
    const base = content.shop.find((s) => s.id === 'energy50');
    expect(base).toMatchObject({ price: 100, payload: { amount: 50 } });
    for (const rate of rates) expect(rate).toBeGreaterThanOrEqual(100 / 50);
    expect(loadGameData().content.shop.length).toBeGreaterThan(0);
  });

  it('selling never beats buying energy (no infinite coin loop via sell + shop)', () => {
    for (const level of levels) {
      const sell = content.config.sellValues[level - 1] as number;
      expect(sell, `level ${level}`).toBeLessThan(energyCost(level) * cheapest);
    }
  });

  it('order coin reward per energy does not decrease with level', () => {
    const per = levels.map((l) => (content.orders.coinByLevel[l - 1] as number) / energyCost(l));
    for (let i = 1; i < per.length; i++)
      expect(per[i], `level ${i + 1}`).toBeGreaterThanOrEqual(per[i - 1] as number);
  });

  it('order xp reward per energy does not decrease with level', () => {
    const per = levels.map((l) => (content.orders.xpByLevel[l - 1] as number) / energyCost(l));
    for (let i = 1; i < per.length; i++)
      expect(per[i], `level ${i + 1}`).toBeGreaterThanOrEqual(per[i - 1] as number);
  });

  it('orders pay more than selling the same item', () => {
    for (const level of levels) {
      expect(content.orders.coinByLevel[level - 1] as number).toBeGreaterThan(
        content.config.sellValues[level - 1] as number,
      );
    }
  });

  it('sells item packs for more than their items bring back', () => {
    for (const s of offer('itemPack')) {
      if (s.type !== 'itemPack') continue;
      const best = Math.max(...s.payload.levels.map((l) => l.level));
      const sold = s.payload.count * (content.config.sellValues[best - 1] as number);
      // On average: a lucky pack may be worth more in orders than it cost.
      const weight = s.payload.levels.reduce((sum, l) => sum + l.weight, 0);
      const delivered =
        s.payload.levels.reduce(
          (sum, l) => sum + l.weight * (content.orders.coinByLevel[l.level - 1] as number),
          0,
        ) *
        (s.payload.count / weight);
      expect(s.price, 'sell + buy loop').toBeGreaterThan(sold);
      expect(s.price, 'buy + deliver loop').toBeGreaterThan(delivered);
    }
  });

  it('cannot profit from an extra generator: its output is still bounded by energy', () => {
    for (const g of content.generators) {
      expect(g.energyCost, g.id).toBeGreaterThan(0);
      for (const e of g.spawnTable)
        expect(content.config.sellValues[e.level - 1] as number).toBeLessThan(
          energyCost(e.level) * cheapest,
        );
    }
    for (const s of offer('generator')) expect(s.price).toBeGreaterThan(0);
  });

  it('gives the daily gift at most once in 20 hours', () => {
    for (const s of offer('dailyGift'))
      if (s.type === 'dailyGift') expect(s.payload.cooldownHours).toBeGreaterThanOrEqual(20);
  });
});
