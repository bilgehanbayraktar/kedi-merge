import type { GameContent, GameState } from '../../core/types';

/**
 * Saved orders may name characters that no longer exist (or repeat one). Give those a free
 * character; what the order asks for and pays stays the same.
 */
export function fitCharacters(state: GameState, content: GameContent): GameState {
  const ids = content.orders.characters.map((c) => c.id);
  const used = new Set<string>();
  const keep = state.orders.map((o) => {
    const ok = ids.includes(o.characterId) && !used.has(o.characterId);
    if (ok) used.add(o.characterId);
    return ok;
  });
  const orders = state.orders.map((o, i) => {
    if (keep[i]) return o;
    const characterId = ids.find((id) => !used.has(id)) ?? ids[0] ?? '';
    used.add(characterId);
    return { ...o, characterId };
  });
  return { ...state, orders };
}
