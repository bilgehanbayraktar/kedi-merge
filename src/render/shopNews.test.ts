import { describe, expect, it } from 'vitest';
import { makeGame, testContent, withBonusChain } from '../core/fixtures';
import { firstLook, shopNews } from './shopNews';

/** The fixture's one-time generator (`fire`, 50 coins, level 2) and a daily gift. */
function game() {
  const content = withBonusChain(testContent());
  content.shop.push({
    id: 'gift',
    name: 'Gift',
    tab: 'gift',
    type: 'dailyGift',
    price: 0,
    payload: { energy: 1, coins: 1, cooldownHours: 20 },
    requiresLevel: 1,
  });
  return makeGame(content).game;
}

describe('shop dots', () => {
  it('marks the gift until it is collected', () => {
    const g = game();
    expect([...shopNews(g, 0, [])]).toEqual(['gift']);
    g.buyShopItem('gift', 0);
    expect([...shopNews(g, 0, [])]).toEqual([]);
    expect([...shopNews(g, 20 * 3_600_000, [])]).toEqual(['gift']);
  });

  it('marks a one-time product when its level comes, until it was looked at', () => {
    const g = game();
    g.buyShopItem('gift', 0);
    expect(firstLook(g, 0, 'resources', [])).toEqual([]); // not for this level yet
    g.addXp(20, 0);
    expect([...shopNews(g, 0, [])]).toEqual(['resources']);
    expect(firstLook(g, 0, 'energy', [])).toEqual([]);
    expect(firstLook(g, 0, 'resources', [])).toEqual(['fire']);
    expect([...shopNews(g, 0, ['fire'])]).toEqual([]);
    expect(firstLook(g, 0, 'resources', ['fire'])).toEqual([]);
  });

  it('marks it again once it can be paid for, and never after it was bought', () => {
    const g = game();
    g.buyShopItem('gift', 0);
    g.addXp(20, 0);
    g.addCoins(60);
    expect([...shopNews(g, 0, ['fire'])]).toEqual(['resources']);
    expect(g.buyShopItem('fire', 0)).toBe('ok');
    g.addCoins(60);
    expect([...shopNews(g, 0, [])]).toEqual([]);
    expect(firstLook(g, 0, 'resources', [])).toEqual([]);
  });
});
