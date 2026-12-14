import chains from './chains.json';
import config from './config.json';
import generators from './generators.json';
import map from './map.json';
import orders from './orders.json';
import shop from './shop.json';
import { validateContent, type GameData, type RawContent } from './schema';

export * from './schema';

export const rawContent: RawContent = { chains, generators, orders, shop, map, config };

/** Load and validate the bundled JSON content. Throws ContentError with a readable list on problems. */
export function loadGameData(): GameData {
  return validateContent(rawContent);
}
