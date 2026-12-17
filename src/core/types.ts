/** Content definitions (shape of src/data JSON) and runtime state types. Pure TS. */

// ---------- Cells (discriminated union; add 'locked' later without touching consumers' switch defaults) ----------
export interface EmptyCell {
  kind: 'empty';
}
export interface ItemCell {
  kind: 'item';
  id: number;
  chainId: string;
  level: number;
}
export interface GeneratorCell {
  kind: 'generator';
  id: number;
  generatorId: string;
}
export type Cell = EmptyCell | ItemCell | GeneratorCell;

// ---------- Content ----------
export interface ChainDef {
  id: string;
  name: string;
  color: string;
  /** Level names, index 0 = level 1. maxLevel = levels.length. */
  levels: string[];
  /** False for a bonus chain: reaching its last level is not part of the final. */
  countsForFinal?: boolean;
  /** Congratulations for the first item of the last level; chains without one celebrate nothing. */
  maxMessage?: string;
}

export interface SpawnWeight {
  level: number;
  weight: number;
}
export interface GeneratorDef {
  id: string;
  name: string;
  chainId: string;
  energyCost: number;
  spawnTable: SpawnWeight[];
  /** Reserved for future use (not enforced in Phase 1). */
  cooldownSeconds?: number;
}

export interface OrderLevelRule {
  /** Applies when player level >= fromLevel (latest matching rule wins). */
  fromLevel: number;
  minItemLevel: number;
  maxItemLevel: number;
}
export interface OrderRules {
  slots: number;
  minItems: number;
  maxItems: number;
  characters: { id: string; name: string }[];
  levelRules: OrderLevelRule[];
  /** Reward per requested item, indexed by item level-1. Order reward = sum over its items. */
  coinByLevel: number[];
  xpByLevel: number[];
  /** Stars for an order, decided by its highest item level (the best matching rule wins). */
  starRules: { minItemLevel: number; stars: number }[];
  /** How often a chain is asked for compared to the others; 1 for chains not listed. */
  chainWeights?: Record<string, number>;
}

export type ShopTab = 'energy' | 'resources' | 'board' | 'gift';

interface ShopBase {
  id: string;
  name: string;
  tab: ShopTab;
  /** Coins. Ignored for `cellUnlock` (the lock has its own price). */
  price: number;
  requiresLevel: number;
}
export type ShopItemDef = ShopBase &
  (
    | { type: 'energy'; payload: { amount: number } }
    /** Random items of a chain the player picks. */
    | { type: 'itemPack'; payload: { count: number; levels: SpawnWeight[] } }
    /** A generator the game does not start with. Sold once; it brings its chain into play. */
    | { type: 'generator'; payload: { generatorId: string } }
    /** Opens the next locked cell. */
    | { type: 'cellUnlock'; payload: Record<string, never> }
    | { type: 'dailyGift'; payload: { energy: number; coins: number; cooldownHours: number } }
  );

export interface Point {
  x: number;
  y: number;
}
/** Where and how a piece of decor stands in its room. */
export interface SlotDef extends Point {
  /** `x`/`y` is the bottom centre of the sprite, so scaling keeps it standing in place. */
  scale: number;
  flipX: boolean;
  /** `ground` lies under everything (rugs), `wall` hangs, `floor` stands and overlaps by `y`. */
  layer: 'ground' | 'floor' | 'wall';
}
export interface LocationDef {
  id: string;
  name: string;
  /** Player level that opens the location. */
  unlockLevel: number;
  /** Position of its node on the map screen. */
  node: Point;
  /** Paid once, when the last task is done. */
  reward: { coins: number; energy: number };
}
export interface TaskDef {
  id: string;
  locationId: string;
  name: string;
  costStars: number;
  costCoins: number;
  decorId: string;
  /** In the coordinates of the location's 720x960 background. */
  slot: SlotDef;
}
export interface MapDef {
  locations: LocationDef[];
  tasks: TaskDef[];
}

export interface StartLayout {
  generators: { generatorId: string; col: number; row: number }[];
  items: { chainId: string; level: number; col: number; row: number }[];
}

export interface LockedCellDef {
  /** [col, row] */
  cell: [number, number];
  /** Opens by itself at this player level. */
  unlockLevel: number;
  /** Price for opening it earlier. */
  coinCost: number;
}

export interface CoreConfig {
  /** `lockedCells` is empty when the feature is off. */
  board: { cols: number; rows: number; lockedCells?: LockedCellDef[] };
  energy: { max: number; regenSeconds: number };
  /** xpThresholds[i] = total XP needed to reach level i+2. */
  xpThresholds: number[];
  /** Coins for selling an item, indexed by level-1 (last value reused for higher levels). */
  sellValues: number[];
  start: StartLayout;
}

export interface GameContent {
  chains: ChainDef[];
  generators: GeneratorDef[];
  orders: OrderRules;
  shop: ShopItemDef[];
  map: MapDef;
  config: CoreConfig;
}

// ---------- State ----------
export interface OrderRequirement {
  chainId: string;
  level: number;
}
export interface Order {
  id: number;
  characterId: string;
  requirements: OrderRequirement[];
  rewardCoins: number;
  rewardXp: number;
  rewardStars: number;
}

export interface EnergyState {
  value: number;
  /** Timestamp (ms) from which the next regen tick is counted. */
  updatedAt: number;
}

export interface GameState {
  cells: Cell[];
  nextId: number;
  energy: EnergyState;
  coins: number;
  xp: number;
  level: number;
  orders: Order[];
  nextOrderId: number;
  maxedChains: string[];
  finalUnlocked: boolean;
  stars: number;
  completedTasks: string[];
  unlockedLocations: string[];
  /** Locked board cells opened so far, as "col_row". */
  unlockedCells: string[];
  /** Generator ids the player has; orders and item packs only offer what these make. */
  ownedGenerators: string[];
  shopState: { dailyGiftAt: number | null };
}
