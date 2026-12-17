import { EventBus } from './eventBus';
import type { GameEventName, GameEvents } from './events';
import { Game } from './game';
import { mulberry32 } from './rng';
import type { GameContent } from './types';

const task = (id: string, locationId: string, costStars: number, costCoins: number) => ({
  id,
  locationId,
  name: id,
  costStars,
  costCoins,
  decorId: id,
  slot: { x: 0, y: 0, scale: 1, flipX: false, layer: 'floor' as const },
});

const generator = (id: string, chainId: string) => ({
  id,
  name: id,
  chainId,
  energyCost: 1,
  spawnTable: [
    { level: 1, weight: 85 },
    { level: 2, weight: 15 },
  ],
});

/** Small content set for tests (independent from src/data). Both generators are on the board. */
export function testContent(overrides: Partial<GameContent> = {}): GameContent {
  return {
    chains: [
      { id: 'a', name: 'A', color: '#f00', levels: ['A1', 'A2', 'A3'] },
      { id: 'b', name: 'B', color: '#0f0', levels: ['B1', 'B2'] },
    ],
    generators: [generator('ga', 'a'), generator('gb', 'b')],
    orders: {
      slots: 3,
      minItems: 1,
      maxItems: 3,
      characters: [
        { id: 'x', name: 'X' },
        { id: 'y', name: 'Y' },
      ],
      levelRules: [
        { fromLevel: 1, minItemLevel: 1, maxItemLevel: 1 },
        { fromLevel: 3, minItemLevel: 1, maxItemLevel: 2 },
      ],
      coinByLevel: [10, 25, 60],
      xpByLevel: [5, 12, 30],
      starRules: [
        { minItemLevel: 1, stars: 1 },
        { minItemLevel: 2, stars: 2 },
      ],
    },
    shop: [
      {
        id: 'energy50',
        name: '+50',
        tab: 'energy',
        type: 'energy',
        price: 100,
        payload: { amount: 50 },
        requiresLevel: 1,
      },
    ],
    map: {
      locations: [
        {
          id: 'home',
          name: 'Home',
          unlockLevel: 1,
          node: { x: 0, y: 0 },
          reward: { coins: 50, energy: 5 },
        },
        {
          id: 'cafe',
          name: 'Cafe',
          unlockLevel: 2,
          node: { x: 0, y: 0 },
          reward: { coins: 0, energy: 0 },
        },
      ],
      tasks: [task('sofa', 'home', 2, 10), task('lamp', 'home', 3, 0), task('table', 'cafe', 1, 5)],
    },
    config: {
      board: { cols: 3, rows: 3 },
      energy: { max: 10, regenSeconds: 120 },
      xpThresholds: [20, 50],
      sellValues: [1, 3, 9],
      start: {
        generators: [
          { generatorId: 'ga', col: 0, row: 0 },
          { generatorId: 'gb', col: 0, row: 1 },
        ],
        items: [],
      },
    },
    ...overrides,
  };
}

/**
 * Adds a bonus chain `c` (two levels, not part of the final) whose generator `gc` is sold by the
 * shop as `fire`: 50 coins from level 2 on.
 */
export function withBonusChain(content: GameContent = testContent()): GameContent {
  content.chains.push({
    id: 'c',
    name: 'C',
    color: '#00f',
    levels: ['C1', 'C2'],
    countsForFinal: false,
  });
  content.generators.push(generator('gc', 'c'));
  content.shop.push({
    id: 'fire',
    name: 'Fire',
    tab: 'resources',
    type: 'generator',
    price: 50,
    payload: { generatorId: 'gc' },
    requiresLevel: 2,
  });
  return content;
}

export function recorder(bus: EventBus) {
  const log: { name: GameEventName; payload: unknown }[] = [];
  const names: GameEventName[] = [
    'ItemMoved',
    'ItemsSwapped',
    'ItemsMerged',
    'ItemSpawned',
    'SpawnFailed',
    'ItemRemoved',
    'ItemSold',
    'EnergyChanged',
    'CoinsChanged',
    'XpGained',
    'LevelUp',
    'OrderCreated',
    'OrderCompleted',
    'ChainMaxReached',
    'FinalUnlocked',
    'ShopPurchased',
    'StarsChanged',
    'TaskCompleted',
    'LocationUnlocked',
    'LocationCompleted',
    'CellUnlocked',
    'GeneratorPlaced',
  ];
  for (const n of names) bus.on(n, (p: GameEvents[typeof n]) => log.push({ name: n, payload: p }));
  return {
    log,
    names: () => log.map((l) => l.name),
    count: (n: GameEventName) => log.filter((l) => l.name === n).length,
    clear: () => (log.length = 0),
  };
}

export function makeGame(content = testContent(), seed = 1, now = 0) {
  const bus = new EventBus((e) => {
    throw e;
  });
  const game = Game.newGame(content, mulberry32(seed), bus, now);
  return { game, bus, rec: recorder(bus), content };
}
