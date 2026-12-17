import { orderStars } from '../../core/game';
import type { GameContent, GameState } from '../../core/types';

/** Open orders pay at least the stars a new order like them would: the rules may have improved. */
export function fitStars(state: GameState, content: GameContent): GameState {
  const orders = state.orders.map((o) => ({
    ...o,
    rewardStars: Math.max(o.rewardStars, orderStars(content.orders, o.requirements)),
  }));
  return { ...state, orders };
}
