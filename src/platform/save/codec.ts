import '../../data/zodSetup';
import { z } from 'zod';
import type { GameContent, GameState } from '../../core/types';
import { fitBoard, type BoardSize } from './fitBoard';
import { fitCharacters } from './fitCharacters';
import { fitStars } from './fitStars';
import { migrate } from './migrations';
import { DEFAULT_SETTINGS, SAVE_VERSION, type SaveData, type Settings } from './types';

const int = z.number().int().nonnegative();
const cell = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('empty') }),
  z.object({ kind: z.literal('item'), id: int, chainId: z.string(), level: int.min(1) }),
  z.object({ kind: z.literal('generator'), id: int, generatorId: z.string() }),
]);

const size = z.number().int().positive();
const boardSchema = z.object({ cols: size, rows: size });

const stateSchema = z.object({
  cells: z.array(cell),
  nextId: int,
  energy: z.object({ value: int, updatedAt: z.number() }),
  coins: int,
  xp: int,
  level: int.min(1),
  orders: z.array(
    z.object({
      id: int,
      characterId: z.string(),
      requirements: z.array(z.object({ chainId: z.string(), level: int.min(1) })).min(1),
      rewardCoins: int,
      rewardXp: int,
      rewardStars: int,
    }),
  ),
  nextOrderId: int,
  maxedChains: z.array(z.string()),
  finalUnlocked: z.boolean(),
  stars: int,
  completedTasks: z.array(z.string()),
  unlockedLocations: z.array(z.string()),
  unlockedCells: z.array(z.string()),
  ownedGenerators: z.array(z.string()),
  shopState: z.object({ dailyGiftAt: z.number().nullable() }),
});

const settingsSchema = z.object({
  sound: z.boolean().default(DEFAULT_SETTINGS.sound),
  music: z.boolean().default(DEFAULT_SETTINGS.music),
  finalSeen: z.boolean().default(DEFAULT_SETTINGS.finalSeen),
  seenProducts: z.array(z.string()).default(DEFAULT_SETTINGS.seenProducts),
});

/** The save must still make sense with the current content. */
function checkAgainstContent(state: GameState, content: GameContent): void {
  const levels = new Map(content.chains.map((c) => [c.id, c.levels.length]));
  const checkItem = (chainId: string, level: number) => {
    if (level > (levels.get(chainId) ?? 0)) throw new Error(`unknown item ${chainId}:${level}`);
  };
  for (const c of state.cells) {
    if (c.kind === 'item') checkItem(c.chainId, c.level);
    if (c.kind === 'generator' && !content.generators.some((g) => g.id === c.generatorId))
      throw new Error(`unknown generator ${c.generatorId}`);
  }
  for (const o of state.orders) for (const r of o.requirements) checkItem(r.chainId, r.level);
}

export function encodeSave(state: GameState, settings: Settings, board: BoardSize): string {
  return JSON.stringify({ saveVersion: SAVE_VERSION, board, state, settings } satisfies SaveData);
}

/** Parse, migrate and validate a save. Throws when it cannot be used. */
export function decodeSave(text: string, content: GameContent): SaveData {
  const raw = migrate(JSON.parse(text) as unknown);
  const board = boardSchema.parse(raw.board);
  const saved: GameState = stateSchema.parse(raw.state);
  if (saved.cells.length !== board.cols * board.rows) throw new Error('board size does not match');
  checkAgainstContent(saved, content);
  return {
    saveVersion: SAVE_VERSION,
    board: content.config.board,
    state: fitStars(fitCharacters(fitBoard(saved, board, content), content), content),
    settings: settingsSchema.parse(raw.settings ?? {}),
  };
}
