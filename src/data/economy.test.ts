import { describe, expect, it } from 'vitest';
import { loadGameData } from './index';

const { content } = loadGameData();
const maxLevel = Math.max(...content.chains.map((c) => c.levels.length));
const levels = Array.from({ length: maxLevel }, (_, i) => i + 1);
/** Energy cost of a level-L item grows as 2^(L-1) (two of the previous level merge). */
const energyCost = (level: number) => 2 ** (level - 1);

describe('economy', () => {
  const rates = content.shop.map((s) => s.cost / s.effect.amount); // coins per energy
  const cheapest = Math.min(...rates);

  it('has an energy pack in the shop', () => {
    expect(content.shop.length).toBeGreaterThan(0);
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
});
