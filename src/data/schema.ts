import './zodSetup';
import { z } from 'zod';
import type { CoreConfig, GameContent, ShopItemDef } from '../core/types';

const id = z.string().regex(/^[a-z0-9_]+$/, 'must be lowercase letters, digits or _');
const posInt = z.number().int().positive();
const numTable = z.array(z.number().nonnegative()).min(1);

export const chainsSchema = z
  .array(
    z.object({
      id,
      name: z.string().min(1),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be #rrggbb'),
      levels: z.array(z.string().min(1)).min(2),
      countsForFinal: z.boolean().default(true),
      maxMessage: z.string().min(1).optional(),
    }),
  )
  .min(1);

export const generatorsSchema = z
  .array(
    z.object({
      id,
      name: z.string().min(1),
      chainId: id,
      energyCost: z.number().int().nonnegative(),
      spawnTable: z.array(z.object({ level: posInt, weight: z.number().positive() })).min(1),
      cooldownSeconds: z.number().nonnegative().optional(),
    }),
  )
  .min(1);

export const ordersSchema = z.object({
  slots: posInt,
  minItems: posInt,
  maxItems: posInt,
  characters: z.array(z.object({ id, name: z.string().min(1) })).min(1),
  levelRules: z
    .array(z.object({ fromLevel: posInt, minItemLevel: posInt, maxItemLevel: posInt }))
    .min(1),
  coinByLevel: numTable,
  xpByLevel: numTable,
  starRules: z.array(z.object({ minItemLevel: posInt, stars: posInt })).min(1),
  chainWeights: z.record(id, z.number().positive()).default({}),
});

const weights = z.array(z.object({ level: posInt, weight: z.number().positive() })).min(1);
const shopBase = {
  id,
  name: z.string().min(1),
  tab: z.enum(['energy', 'resources', 'board', 'gift']),
  price: z.number().int().nonnegative(),
  requiresLevel: posInt,
};

export const shopSchema = z.array(
  z.discriminatedUnion('type', [
    z.object({ ...shopBase, type: z.literal('energy'), payload: z.object({ amount: posInt }) }),
    z.object({
      ...shopBase,
      type: z.literal('itemPack'),
      payload: z.object({ count: posInt, levels: weights }),
    }),
    z.object({
      ...shopBase,
      type: z.literal('generator'),
      payload: z.object({ generatorId: id }),
    }),
    z.object({ ...shopBase, type: z.literal('cellUnlock'), payload: z.object({}).strict() }),
    z.object({
      ...shopBase,
      type: z.literal('dailyGift'),
      payload: z.object({
        energy: z.number().int().nonnegative(),
        coins: z.number().int().nonnegative(),
        cooldownHours: posInt,
      }),
    }),
  ]),
);

const point = z.object({ x: z.number(), y: z.number() });
const count = z.number().int().nonnegative();

export const mapSchema = z.object({
  locations: z
    .array(
      z.object({
        id,
        name: z.string().min(1),
        unlockLevel: posInt,
        node: point,
        reward: z.object({ coins: count, energy: count }),
      }),
    )
    .min(1),
  tasks: z
    .array(
      z.object({
        id,
        locationId: id,
        name: z.string().min(1),
        costStars: posInt,
        costCoins: count,
        decorId: id,
        slot: point.extend({
          scale: z.number().positive().default(1),
          flipX: z.boolean().default(false),
          layer: z.enum(['ground', 'floor', 'wall']).default('floor'),
        }),
      }),
    )
    .min(1),
});

const monthDay = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'must be MM-DD');
const range = z
  .tuple([z.number().nonnegative(), z.number().nonnegative()])
  .refine(([min, max]) => min <= max, 'must be [min, max]');

export const configSchema = z.object({
  board: z.object({
    cols: posInt,
    rows: posInt,
    lockedCells: z
      .array(
        z.object({
          cell: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
          unlockLevel: posInt,
          coinCost: posInt,
        }),
      )
      .default([]),
  }),
  energy: z.object({ max: posInt, regenSeconds: posInt }),
  xpThresholds: z.array(posInt),
  sellValues: numTable,
  start: z.object({
    // Negative col/row count from the far edge (-1 = last), so one layout serves several sizes.
    generators: z.array(
      z.object({ generatorId: id, col: z.number().int(), row: z.number().int() }),
    ),
    items: z.array(
      z.object({ chainId: id, level: posInt, col: z.number().int(), row: z.number().int() }),
    ),
  }),
  features: z.record(z.string(), z.boolean()),
  animator: z.object({
    type: z.enum(['noop', 'basic']),
    /** Milliseconds. */
    durations: z.object({
      move: posInt,
      mergeSlide: posInt,
      mergePop: posInt,
      spawn: posInt,
      deliver: posInt,
      sell: posInt,
      invalid: posInt,
      press: posInt,
      shake: posInt,
      breathe: posInt,
      popup: posInt,
      decorPop: posInt,
      unlock: posInt,
      starFly: posInt,
    }),
  }),
  /** How strongly the dark theme dims backgrounds and placeholders. */
  theme: z.object({ darkDim: z.number().min(0).max(1) }),
  /** The seasonal theme: when it shows by itself, and its snow (lengths in game pixels). */
  season: z.object({
    id,
    mode: z.enum(['auto', 'on', 'off']),
    start: monthDay,
    end: monthDay,
    snow: z.object({
      count: z.number().int().nonnegative(),
      minCount: z.number().int().nonnegative(),
      minFps: posInt,
      nearShare: z.number().min(0).max(1),
      size: range,
      alpha: range,
      speed: range,
      sway: range,
    }),
  }),
  hintText: z.string(),
  finalMessage: z.string(),
  /** Optional photo shown on the final screen (path under public/). */
  finalImage: z.string().optional(),
});

export type FullConfig = z.infer<typeof configSchema> & CoreConfig;

export interface RawContent {
  chains: unknown;
  generators: unknown;
  orders: unknown;
  shop: unknown;
  map: unknown;
  config: unknown;
}

export interface GameData {
  content: GameContent;
  config: FullConfig;
}

export class ContentError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid game content:\n - ${problems.join('\n - ')}`);
    this.name = 'ContentError';
  }
}

function parse<T>(file: string, schema: z.ZodType<T>, raw: unknown, problems: string[]): T | null {
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  for (const issue of r.error.issues) {
    problems.push(`${file}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  return null;
}

/** Validate raw JSON (schema + cross references). Throws ContentError listing every problem. */
export function validateContent(raw: RawContent): GameData {
  const problems: string[] = [];
  const chains = parse('chains.json', chainsSchema, raw.chains, problems);
  const generators = parse('generators.json', generatorsSchema, raw.generators, problems);
  const orders = parse('orders.json', ordersSchema, raw.orders, problems);
  const shop = parse('shop.json', shopSchema, raw.shop, problems);
  const map = parse('map.json', mapSchema, raw.map, problems);
  const config = parse('config.json', configSchema, raw.config, problems);
  if (!chains || !generators || !orders || !shop || !map || !config)
    throw new ContentError(problems);

  const dup = (file: string, ids: string[]) => {
    for (const x of new Set(ids.filter((v, i) => ids.indexOf(v) !== i)))
      problems.push(`${file}: duplicate id "${x}"`);
  };
  dup(
    'chains.json',
    chains.map((c) => c.id),
  );
  dup(
    'generators.json',
    generators.map((g) => g.id),
  );
  dup(
    'shop.json',
    shop.map((s) => s.id),
  );
  dup(
    'orders.json characters',
    orders.characters.map((c) => c.id),
  );

  const chainById = new Map(chains.map((c) => [c.id, c]));
  const maxLevelAny = Math.max(...chains.map((c) => c.levels.length));
  if (!chains.some((c) => c.countsForFinal))
    problems.push('chains.json: at least one chain must count for the final');

  generators.forEach((g, i) => {
    const chain = chainById.get(g.chainId);
    if (!chain)
      return void problems.push(`generators.json: [${i}].chainId: unknown chain "${g.chainId}"`);
    g.spawnTable.forEach((e, j) => {
      if (e.level > chain.levels.length)
        problems.push(
          `generators.json: [${i}].spawnTable[${j}].level: ${e.level} exceeds max level ${chain.levels.length} of chain "${chain.id}"`,
        );
    });
  });

  if (orders.characters.length < orders.slots)
    problems.push(
      `orders.json: characters has ${orders.characters.length} entries, need at least ${orders.slots} (one per order slot)`,
    );
  if (orders.minItems > orders.maxItems)
    problems.push('orders.json: minItems is greater than maxItems');
  const rules = orders.levelRules;
  if (!rules.some((r) => r.fromLevel === 1))
    problems.push('orders.json: levelRules needs a rule with fromLevel 1');
  rules.forEach((r, i) => {
    if (r.minItemLevel > r.maxItemLevel)
      problems.push(`orders.json: levelRules[${i}]: minItemLevel > maxItemLevel`);
  });
  if (!orders.starRules.some((r) => r.minItemLevel === 1))
    problems.push('orders.json: starRules needs a rule with minItemLevel 1');
  for (const chainId of Object.keys(orders.chainWeights))
    if (!chainById.has(chainId))
      problems.push(`orders.json: chainWeights: unknown chain "${chainId}"`);
  for (const key of ['coinByLevel', 'xpByLevel'] as const) {
    if (orders[key].length < maxLevelAny)
      problems.push(
        `orders.json: ${key} has ${orders[key].length} entries, need at least ${maxLevelAny} (longest chain)`,
      );
  }

  if (config.sellValues.length < maxLevelAny)
    problems.push(
      `config.json: sellValues has ${config.sellValues.length} entries, need at least ${maxLevelAny} (longest chain)`,
    );
  if (config.xpThresholds.some((t, i, a) => i > 0 && t <= (a[i - 1] as number)))
    problems.push('config.json: xpThresholds must be strictly increasing');

  dup(
    'map.json locations',
    map.locations.map((l) => l.id),
  );
  dup(
    'map.json tasks',
    map.tasks.map((t) => t.id),
  );
  const maxPlayerLevel = config.xpThresholds.length + 1;
  if (!map.locations.some((l) => l.unlockLevel === 1))
    problems.push('map.json: locations needs one with unlockLevel 1');
  map.locations.forEach((l, i) => {
    if (l.unlockLevel > maxPlayerLevel)
      problems.push(
        `map.json: locations[${i}].unlockLevel: ${l.unlockLevel} is above the highest player level ${maxPlayerLevel}`,
      );
    if (!map.tasks.some((t) => t.locationId === l.id))
      problems.push(`map.json: locations[${i}]: "${l.id}" has no tasks`);
  });
  map.tasks.forEach((t, i) => {
    if (!map.locations.some((l) => l.id === t.locationId))
      problems.push(`map.json: tasks[${i}].locationId: unknown location "${t.locationId}"`);
  });

  const generatorIds = new Set(generators.map((g) => g.id));
  const taken = new Set<number>();
  const resolve = (value: number, size: number) => (value < 0 ? size + value : value);
  const place = (what: string, pos: { col: number; row: number }) => {
    const { cols, rows } = config.board;
    const col = resolve(pos.col, cols);
    const row = resolve(pos.row, rows);
    if (col < 0 || col >= cols || row < 0 || row >= rows)
      return void problems.push(
        `config.json: start.${what}: (${pos.col},${pos.row}) is outside the ${cols}x${rows} board`,
      );
    // The core only sees absolute positions.
    pos.col = col;
    pos.row = row;
    const k = row * config.board.cols + col;
    if (taken.has(k))
      problems.push(`config.json: start.${what}: cell (${col},${row}) is used twice`);
    taken.add(k);
  };
  config.start.generators.forEach((g, i) => {
    if (!generatorIds.has(g.generatorId))
      problems.push(
        `config.json: start.generators[${i}].generatorId: unknown generator "${g.generatorId}"`,
      );
    place(`generators[${i}]`, g);
  });
  config.start.items.forEach((it, i) => {
    const chain = chainById.get(it.chainId);
    if (!chain)
      problems.push(`config.json: start.items[${i}].chainId: unknown chain "${it.chainId}"`);
    else if (it.level > chain.levels.length)
      problems.push(
        `config.json: start.items[${i}].level: ${it.level} exceeds max level ${chain.levels.length}`,
      );
    place(`items[${i}]`, it);
  });

  const minChain = Math.min(...chains.map((c) => c.levels.length));
  shop.forEach((item, i) => {
    const where = `shop.json: [${i}]`;
    if (item.type !== 'cellUnlock' && item.type !== 'dailyGift' && item.price <= 0)
      problems.push(`${where}.price: must be positive`);
    if (item.type === 'itemPack' && item.payload.levels.some((l) => l.level > minChain))
      problems.push(`${where}.payload.levels: a level above ${minChain} (shortest chain)`);
    if (item.type === 'generator') {
      const { generatorId } = item.payload;
      if (!generatorIds.has(generatorId))
        problems.push(`${where}.payload.generatorId: unknown generator "${generatorId}"`);
      if (config.start.generators.some((g) => g.generatorId === generatorId))
        problems.push(
          `${where}.payload.generatorId: the game already starts with "${generatorId}"`,
        );
    }
  });

  const locked = new Set<number>();
  config.board.lockedCells.forEach((l, i) => {
    const [col, row] = l.cell;
    const where = `config.json: board.lockedCells[${i}]`;
    if (col >= config.board.cols || row >= config.board.rows)
      return void problems.push(`${where}: (${col},${row}) is outside the board`);
    const k = row * config.board.cols + col;
    if (locked.has(k)) problems.push(`${where}: cell (${col},${row}) is listed twice`);
    if (taken.has(k)) problems.push(`${where}: cell (${col},${row}) is used by the start layout`);
    if (l.unlockLevel > maxPlayerLevel)
      problems.push(`${where}: unlockLevel is above the highest player level ${maxPlayerLevel}`);
    locked.add(k);
  });

  if (problems.length) throw new ContentError(problems);
  // With the feature off the core never sees a lock.
  if (!config.features.lockedCells) config.board.lockedCells = [];
  // Likewise the shop only offers what is switched on.
  const offered = shop.filter((item) => {
    if (item.type === 'energy') return true;
    if (!config.features.shopV2) return false;
    if (item.type === 'cellUnlock') return config.features.lockedCells === true;
    if (item.type === 'dailyGift') return config.features.dailyReward === true;
    return true;
  }) as ShopItemDef[];
  return {
    content: { chains, generators, orders, shop: offered, map, config },
    config,
  };
}
