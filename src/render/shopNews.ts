/** Which parts of the shop deserve a dot. Phaser-free so it can be unit tested. */
import type { Game } from '../core/game';
import type { ShopItemDef, ShopTab } from '../core/types';

/** A one-time product the player has reached the level for and not bought yet. */
function onOffer(game: Game, item: ShopItemDef, now: number): boolean {
  if (item.type !== 'generator') return false;
  const status = game.shopStatus(item.id, now);
  return status !== 'owned' && status !== 'level_locked';
}

/**
 * Tabs with something to collect (the daily gift), or with a one-time product the player has never
 * looked at or can pay for by now. `seen` are the products already looked at.
 */
export function shopNews(game: Game, now: number, seen: readonly string[]): Set<ShopTab> {
  const tabs = new Set<ShopTab>();
  for (const item of game.content.shop) {
    const ready = game.shopStatus(item.id, now) === 'ok';
    const news =
      item.type === 'dailyGift'
        ? ready
        : onOffer(game, item, now) && (ready || !seen.includes(item.id));
    if (news) tabs.add(item.tab);
  }
  return tabs;
}

/** One-time products on a tab the player is looking at for the first time. */
export function firstLook(
  game: Game,
  now: number,
  tab: ShopTab,
  seen: readonly string[],
): string[] {
  return game.content.shop
    .filter((i) => i.tab === tab && onOffer(game, i, now) && !seen.includes(i.id))
    .map((i) => i.id);
}
