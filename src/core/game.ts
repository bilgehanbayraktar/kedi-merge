import { EventBus } from './eventBus';
import { MapProgress, type TaskResult } from './map';
import { pickWeighted, randInt, type Rng } from './rng';
import type {
  Cell,
  ChainDef,
  GameContent,
  GameState,
  GeneratorCell,
  GeneratorDef,
  ItemCell,
  LockedCellDef,
  Order,
  OrderRequirement,
  OrderRules,
} from './types';

export type UnlockResult = 'ok' | 'not_locked' | 'not_enough_coins';

/** Stable name of a board cell, used in saves. */
export const cellId = (col: number, row: number) => `${col}_${row}`;

export type MoveResult = 'moved' | 'merged' | 'swapped' | 'noop';
export type TapResult = 'spawned' | 'no_energy' | 'board_full' | 'invalid';
export type PurchaseResult =
  | 'ok'
  | 'not_enough_coins'
  | 'unknown_item'
  | 'level_locked'
  | 'needs_choice'
  | 'board_full'
  | 'owned'
  | 'nothing_locked'
  | 'not_ready';
export type GrantResult = 'ok' | 'owned' | 'board_full';

/** Stars an order pays: set by the hardest item it asks for. */
export function orderStars(
  rules: Pick<OrderRules, 'starRules'>,
  requirements: readonly OrderRequirement[],
): number {
  const highest = Math.max(...requirements.map((r) => r.level));
  return Math.max(
    0,
    ...rules.starRules.filter((r) => highest >= r.minItemLevel).map((r) => r.stars),
  );
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * Pure game logic. All time-dependent methods take `now` (ms), all randomness comes from `rng`.
 * State changes happen immediately; events are fire-and-forget notifications.
 */
export class Game {
  private s: GameState;
  private chains = new Map<string, ChainDef>();
  private generators = new Map<string, GeneratorDef>();
  /** Read-only questions about locations and tasks. */
  readonly map: MapProgress;

  constructor(
    readonly content: GameContent,
    private rng: Rng,
    readonly bus: EventBus,
    state: GameState,
  ) {
    for (const c of content.chains) this.chains.set(c.id, c);
    for (const g of content.generators) this.generators.set(g.id, g);
    this.s = state;
    this.map = new MapProgress(content.map, () => this.s);
    // A new or loaded game already has what its level opens; nothing to announce.
    for (const loc of this.map.pendingUnlocks()) this.s.unlockedLocations.push(loc.id);
    // Same for cells. A cell that already holds something (a save from before locks) stays open.
    for (const lock of content.config.board.lockedCells ?? []) {
      const [col, row] = lock.cell;
      const occupied = this.s.cells[row * this.cols + col]?.kind !== 'empty';
      if (occupied || lock.unlockLevel <= this.s.level) this.markUnlocked(cellId(col, row));
    }
    // And generators: whatever stands on the board is the player's (a new game, an older save).
    for (const c of this.s.cells)
      if (c.kind === 'generator' && !this.ownsGenerator(c.generatorId))
        this.s.ownedGenerators.push(c.generatorId);
  }

  // ---------- Construction ----------
  static newGame(content: GameContent, rng: Rng, bus: EventBus, now: number): Game {
    const { board, energy, start } = content.config;
    const cells: Cell[] = Array.from({ length: board.cols * board.rows }, () => ({
      kind: 'empty' as const,
    }));
    let nextId = 1;
    for (const g of start.generators) {
      cells[g.row * board.cols + g.col] = {
        kind: 'generator',
        id: nextId++,
        generatorId: g.generatorId,
      };
    }
    for (const i of start.items) {
      cells[i.row * board.cols + i.col] = {
        kind: 'item',
        id: nextId++,
        chainId: i.chainId,
        level: i.level,
      };
    }
    const state: GameState = {
      cells,
      nextId,
      energy: { value: energy.max, updatedAt: now },
      coins: 0,
      xp: 0,
      level: 1,
      orders: [],
      nextOrderId: 1,
      maxedChains: [],
      finalUnlocked: false,
      stars: 0,
      completedTasks: [],
      unlockedLocations: [],
      unlockedCells: [],
      ownedGenerators: [],
      shopState: { dailyGiftAt: null },
    };
    const game = new Game(content, rng, bus, state);
    game.fillOrders(false);
    return game;
  }

  static fromState(content: GameContent, rng: Rng, bus: EventBus, state: GameState): Game {
    return new Game(content, rng, bus, clone(state));
  }

  // ---------- Read access ----------
  /** Deep copy, safe to serialize. */
  snapshot(): GameState {
    return clone(this.s);
  }
  get cells(): readonly Cell[] {
    return this.s.cells;
  }
  get coins(): number {
    return this.s.coins;
  }
  get xp(): number {
    return this.s.xp;
  }
  get level(): number {
    return this.s.level;
  }
  get stars(): number {
    return this.s.stars;
  }
  get orders(): readonly Order[] {
    return this.s.orders;
  }
  get finalUnlocked(): boolean {
    return this.s.finalUnlocked;
  }
  get cols(): number {
    return this.content.config.board.cols;
  }
  get rows(): number {
    return this.content.config.board.rows;
  }
  chainMaxLevel(chainId: string): number {
    return this.chain(chainId).levels.length;
  }
  ownsGenerator(generatorId: string): boolean {
    return this.s.ownedGenerators.includes(generatorId);
  }
  /** Chains the player has a generator for: the only ones orders ask for and item packs offer. */
  availableChains(): ChainDef[] {
    const made = new Set(this.s.ownedGenerators.map((id) => this.generators.get(id)?.chainId));
    return this.content.chains.filter((c) => made.has(c.id));
  }
  /** Total XP needed for the next level, or null at max level. */
  xpForNextLevel(): number | null {
    return this.content.config.xpThresholds[this.s.level - 1] ?? null;
  }
  findItem(itemId: number): { item: ItemCell; cell: number } | null {
    const idx = this.s.cells.findIndex((c) => c.kind === 'item' && c.id === itemId);
    return idx < 0 ? null : { item: this.s.cells[idx] as ItemCell, cell: idx };
  }
  sellValue(level: number): number {
    const v = this.content.config.sellValues;
    return v[Math.min(level, v.length) - 1] ?? 0;
  }

  // ---------- Board actions ----------
  moveItem(from: number, to: number): MoveResult {
    const cells = this.s.cells;
    if (!this.inBounds(from) || !this.inBounds(to) || from === to) return 'noop';
    if (this.lockAt(to)) return 'noop';
    const a = cells[from] as Cell;
    const b = cells[to] as Cell;
    if (a.kind === 'empty') return 'noop';

    if (b.kind === 'empty') {
      cells[to] = a;
      cells[from] = { kind: 'empty' };
      this.bus.emit('ItemMoved', { cell: a, from, to });
      return 'moved';
    }

    if (
      a.kind === 'item' &&
      b.kind === 'item' &&
      a.chainId === b.chainId &&
      a.level === b.level &&
      a.level < this.chainMaxLevel(a.chainId)
    ) {
      const result: ItemCell = {
        kind: 'item',
        id: this.s.nextId++,
        chainId: a.chainId,
        level: a.level + 1,
      };
      cells[from] = { kind: 'empty' };
      cells[to] = result;
      this.bus.emit('ItemsMerged', { from, to, removed: [a, b], result });
      this.checkChainMax(result);
      return 'merged';
    }

    cells[from] = b;
    cells[to] = a;
    this.bus.emit('ItemsSwapped', { a: from, b: to, cellA: b, cellB: a });
    return 'swapped';
  }

  tapGenerator(cell: number, now: number): TapResult {
    const g = this.s.cells[cell];
    if (!g || g.kind !== 'generator') return 'invalid';
    const def = this.generators.get(g.generatorId);
    if (!def) return 'invalid';

    this.refreshEnergy(now);
    if (this.s.energy.value < def.energyCost) {
      this.bus.emit('SpawnFailed', { reason: 'no_energy', cell });
      return 'no_energy';
    }
    const target = this.nearestEmpty(cell);
    if (target === null) {
      this.bus.emit('SpawnFailed', { reason: 'board_full', cell });
      return 'board_full';
    }

    this.s.energy.value -= def.energyCost;
    this.emitEnergy(now);
    const level = pickWeighted(this.rng, def.spawnTable).level;
    this.placeNewItem(def.chainId, level, target, cell);
    return 'spawned';
  }

  /** Spawn an item without energy (debug tools, rewards). Returns target cell or null if board full. */
  addItem(chainId: string, level: number): number | null {
    this.chain(chainId);
    const target = this.nearestEmpty(Math.floor(this.s.cells.length / 2));
    if (target === null) return null;
    this.placeNewItem(chainId, level, target, null);
    return target;
  }

  sellItem(itemId: number): boolean {
    const found = this.findItem(itemId);
    if (!found) return false;
    const coins = this.sellValue(found.item.level);
    this.s.cells[found.cell] = { kind: 'empty' };
    this.bus.emit('ItemRemoved', { item: found.item, cell: found.cell, reason: 'sold' });
    this.bus.emit('ItemSold', { item: found.item, cell: found.cell, coins });
    this.addCoins(coins);
    return true;
  }

  // ---------- Energy ----------
  getEnergy(now: number): number {
    this.refreshEnergy(now);
    return this.s.energy.value;
  }
  /** ms until next energy point, null when full. */
  nextEnergyInMs(now: number): number | null {
    const e = this.s.energy;
    if (e.value >= this.content.config.energy.max) return null;
    const regen = this.content.config.energy.regenSeconds * 1000;
    return Math.max(0, regen - (now - e.updatedAt));
  }
  /** Advance time-based state (energy regen). Call periodically and on resume. */
  tick(now: number): void {
    if (this.refreshEnergy(now)) this.emitEnergy(now);
  }
  /** Add energy; may exceed max (purchased energy is never wasted). */
  addEnergy(amount: number, now: number): void {
    this.refreshEnergy(now);
    this.s.energy.value += amount;
    this.emitEnergy(now);
  }

  // ---------- Economy / shop ----------
  addStars(delta: number): void {
    if (delta === 0) return;
    this.s.stars += delta;
    this.bus.emit('StarsChanged', { stars: this.s.stars, delta });
  }
  addCoins(delta: number): void {
    if (delta === 0) return;
    this.s.coins += delta;
    this.bus.emit('CoinsChanged', { coins: this.s.coins, delta });
  }
  /**
   * Buys (or claims) a shop item. `choice` is the chain id for an item pack. Nothing changes unless
   * the result is 'ok'.
   */
  buyShopItem(shopItemId: string, now: number, choice?: string): PurchaseResult {
    const item = this.content.shop.find((i) => i.id === shopItemId);
    if (!item) return 'unknown_item';
    const check = this.shopStatus(shopItemId, now, choice);
    if (check !== 'ok') return check;
    const price = this.shopPrice(shopItemId);

    switch (item.type) {
      case 'energy':
        this.addCoins(-price);
        this.addEnergy(item.payload.amount, now);
        break;
      case 'itemPack':
        this.addCoins(-price);
        for (let i = 0; i < item.payload.count; i++)
          this.addItem(choice as string, pickWeighted(this.rng, item.payload.levels).level);
        break;
      case 'generator':
        this.addCoins(-price);
        this.grantGenerator(item.payload.generatorId);
        break;
      case 'cellUnlock': {
        const lock = this.nextLock() as LockedCellDef;
        this.unlockCell(cellId(...lock.cell));
        break;
      }
      case 'dailyGift':
        this.s.shopState.dailyGiftAt = now;
        this.addCoins(item.payload.coins);
        this.addEnergy(item.payload.energy, now);
        break;
    }
    this.bus.emit('ShopPurchased', { shopItemId, cost: price });
    return 'ok';
  }

  /** What buying would answer right now. Without `choice`, items that need one say so last. */
  shopStatus(shopItemId: string, now: number, choice?: string): PurchaseResult {
    const item = this.content.shop.find((i) => i.id === shopItemId);
    if (!item) return 'unknown_item';
    if (item.type === 'generator' && this.ownsGenerator(item.payload.generatorId)) return 'owned';
    if (this.s.level < item.requiresLevel) return 'level_locked';
    if (item.type === 'dailyGift') return this.giftWaitMs(shopItemId, now) ? 'not_ready' : 'ok';
    if (item.type === 'cellUnlock' && !this.nextLock()) return 'nothing_locked';
    if (this.s.coins < this.shopPrice(shopItemId)) return 'not_enough_coins';

    if (item.type === 'generator' && this.freeCells() < 1) return 'board_full';
    if (item.type === 'itemPack') {
      if (this.freeCells() < item.payload.count) return 'board_full';
      if (!this.availableChains().some((c) => c.id === choice)) return 'needs_choice';
    }
    return 'ok';
  }

  /** Current price; for a cell it is the price of the next lock. */
  shopPrice(shopItemId: string): number {
    const item = this.content.shop.find((i) => i.id === shopItemId);
    if (!item) return 0;
    return item.type === 'cellUnlock' ? (this.nextLock()?.coinCost ?? 0) : item.price;
  }

  /** Time until the daily gift can be claimed again; 0 when it is ready. */
  giftWaitMs(shopItemId: string, now: number): number {
    const item = this.content.shop.find((i) => i.id === shopItemId);
    const last = this.s.shopState.dailyGiftAt;
    if (item?.type !== 'dailyGift' || last === null) return 0;
    const cooldown = item.payload.cooldownHours * 3_600_000;
    // Capped, so a clock set back cannot make the wait longer than one cooldown.
    return Math.min(cooldown, Math.max(0, last + cooldown - now));
  }

  /** The locked cell that would open next by level. */
  nextLock(): LockedCellDef | null {
    const open = (this.content.config.board.lockedCells ?? []).filter(
      (l) => !this.s.unlockedCells.includes(cellId(...l.cell)),
    );
    return open.sort((a, b) => a.unlockLevel - b.unlockLevel)[0] ?? null;
  }

  /** Puts a generator the player does not have yet on the board. A second call changes nothing. */
  grantGenerator(generatorId: string): GrantResult {
    if (!this.generators.has(generatorId)) throw new Error(`Unknown generator: ${generatorId}`);
    if (this.ownsGenerator(generatorId)) return 'owned';
    const to = this.lastEmpty();
    if (to === null) return 'board_full';
    const cell: GeneratorCell = { kind: 'generator', id: this.s.nextId++, generatorId };
    this.s.cells[to] = cell;
    this.s.ownedGenerators.push(generatorId);
    this.bus.emit('GeneratorPlaced', { cell, to });
    return 'ok';
  }

  private freeCells(): number {
    return this.s.cells.filter((_, i) => this.isFree(i)).length;
  }

  // ---------- Progression ----------
  addXp(amount: number, now: number): void {
    if (amount <= 0) return;
    this.s.xp += amount;
    const thresholds = this.content.config.xpThresholds;
    const leveled: number[] = [];
    for (let t = thresholds[this.s.level - 1]; t !== undefined && this.s.xp >= t;) {
      this.s.level++;
      leveled.push(this.s.level);
      t = thresholds[this.s.level - 1];
    }
    this.bus.emit('XpGained', { amount, xp: this.s.xp, level: this.s.level });
    if (leveled.length) {
      this.refreshEnergy(now);
      const max = this.content.config.energy.max;
      if (this.s.energy.value < max) {
        this.s.energy.value = max;
        this.s.energy.updatedAt = now;
      }
      this.emitEnergy(now);
      for (const level of leveled) this.bus.emit('LevelUp', { level });
      this.unlockLocations();
      this.unlockCellsForLevel();
    }
  }

  // ---------- Locked cells ----------
  /** The lock on a cell, or null when the cell is open. */
  lockAt(index: number): LockedCellDef | null {
    const col = index % this.cols;
    const row = Math.floor(index / this.cols);
    const lock = this.content.config.board.lockedCells?.find(
      (l) => l.cell[0] === col && l.cell[1] === row,
    );
    return lock && !this.s.unlockedCells.includes(cellId(col, row)) ? lock : null;
  }

  /** Opens a locked cell early, for coins. `id` is "col_row". */
  unlockCell(id: string): UnlockResult {
    const lock = this.content.config.board.lockedCells?.find((l) => cellId(...l.cell) === id);
    if (!lock || this.s.unlockedCells.includes(id)) return 'not_locked';
    if (this.s.coins < lock.coinCost) return 'not_enough_coins';
    this.addCoins(-lock.coinCost);
    this.markUnlocked(id);
    this.bus.emit('CellUnlocked', { cellId: id });
    return 'ok';
  }

  private unlockCellsForLevel(): void {
    for (const lock of this.content.config.board.lockedCells ?? []) {
      const id = cellId(...lock.cell);
      if (lock.unlockLevel > this.s.level || this.s.unlockedCells.includes(id)) continue;
      this.markUnlocked(id);
      this.bus.emit('CellUnlocked', { cellId: id });
    }
  }

  private markUnlocked(id: string): void {
    if (!this.s.unlockedCells.includes(id)) this.s.unlockedCells.push(id);
  }

  // ---------- Map ----------
  /** Spends stars and coins on a task; finishing a location pays its reward. */
  completeTask(taskId: string, now: number): TaskResult {
    const status = this.map.taskStatus(taskId);
    const task = this.map.task(taskId);
    if (status !== 'ok' || !task) return status;
    this.s.completedTasks.push(task.id);
    this.addStars(-task.costStars);
    this.addCoins(-task.costCoins);
    this.bus.emit('TaskCompleted', {
      taskId,
      locationId: task.locationId,
      decorId: task.decorId,
    });
    const location = this.map.location(task.locationId);
    if (location && this.map.isComplete(location.id)) {
      this.bus.emit('LocationCompleted', { locationId: location.id });
      this.addCoins(location.reward.coins);
      if (location.reward.energy > 0) this.addEnergy(location.reward.energy, now);
    }
    return 'ok';
  }

  /** Open every location regardless of level (debug). */
  unlockAllLocations(): void {
    for (const loc of this.map.locations) this.unlockLocation(loc.id);
  }

  private unlockLocations(): void {
    for (const loc of this.map.pendingUnlocks()) this.unlockLocation(loc.id);
  }

  private unlockLocation(id: string): void {
    if (this.s.unlockedLocations.includes(id)) return;
    this.s.unlockedLocations.push(id);
    this.bus.emit('LocationUnlocked', { locationId: id });
  }

  // ---------- Orders ----------
  /** Cell indices of board items satisfying the order (one per requirement), or null. */
  matchOrder(order: Order): number[] | null {
    const used = new Set<number>();
    for (const req of order.requirements) {
      const idx = this.s.cells.findIndex(
        (c, i) =>
          !used.has(i) && c.kind === 'item' && c.chainId === req.chainId && c.level === req.level,
      );
      if (idx < 0) return null;
      used.add(idx);
    }
    return [...used];
  }
  canDeliver(orderId: number): boolean {
    const o = this.s.orders.find((x) => x.id === orderId);
    return !!o && this.matchOrder(o) !== null;
  }
  /** Item ids on the board that some open order asks for (for highlighting). */
  neededItemIds(): Set<number> {
    const needed = new Set<number>();
    const used = new Set<number>();
    for (const o of this.s.orders) {
      for (const req of o.requirements) {
        const idx = this.s.cells.findIndex(
          (c, i) =>
            !used.has(i) && c.kind === 'item' && c.chainId === req.chainId && c.level === req.level,
        );
        if (idx >= 0) {
          used.add(idx);
          needed.add((this.s.cells[idx] as ItemCell).id);
        }
      }
    }
    return needed;
  }
  deliverOrder(orderId: number, now: number): boolean {
    const slot = this.s.orders.findIndex((x) => x.id === orderId);
    const order = this.s.orders[slot];
    if (!order) return false;
    const match = this.matchOrder(order);
    if (!match) return false;
    for (const idx of match) {
      const item = this.s.cells[idx] as ItemCell;
      this.s.cells[idx] = { kind: 'empty' };
      this.bus.emit('ItemRemoved', { item, cell: idx, reason: 'delivered' });
    }
    this.s.orders.splice(slot, 1);
    this.bus.emit('OrderCompleted', {
      order,
      coins: order.rewardCoins,
      xp: order.rewardXp,
      stars: order.rewardStars,
    });
    this.addCoins(order.rewardCoins);
    this.addStars(order.rewardStars);
    this.addXp(order.rewardXp, now);
    this.fillOrders(true);
    return true;
  }
  /** Replace all orders with fresh ones (debug). */
  refreshOrders(): void {
    this.s.orders = [];
    this.fillOrders(true);
  }

  // ---------- Internals ----------
  private fillOrders(emit: boolean): void {
    while (this.s.orders.length < this.content.orders.slots) {
      const order = this.generateOrder();
      this.s.orders.push(order);
      if (emit) this.bus.emit('OrderCreated', { order });
    }
  }

  private generateOrder(): Order {
    const rules = this.content.orders;
    const rule =
      [...rules.levelRules].reverse().find((r) => r.fromLevel <= this.s.level) ??
      rules.levelRules[0];
    const count = randInt(this.rng, rules.minItems, rules.maxItems);
    const chains = this.availableChains().map((chain) => ({
      chain,
      weight: rules.chainWeights?.[chain.id] ?? 1,
    }));
    const requirements: OrderRequirement[] = [];
    for (let i = 0; i < count; i++) {
      const { chain } = pickWeighted(this.rng, chains);
      const lo = Math.min(rule?.minItemLevel ?? 1, chain.levels.length);
      const hi = Math.min(rule?.maxItemLevel ?? 1, chain.levels.length);
      requirements.push({ chainId: chain.id, level: randInt(this.rng, lo, Math.max(lo, hi)) });
    }
    const sum = (table: number[]) =>
      requirements.reduce((s, r) => s + (table[r.level - 1] ?? 0), 0);
    // Orders on screen come from different characters, as long as there are enough of them.
    const taken = new Set(this.s.orders.map((o) => o.characterId));
    const free = rules.characters.filter((c) => !taken.has(c.id));
    const pool = free.length > 0 ? free : rules.characters;
    const characterId = pool[randInt(this.rng, 0, pool.length - 1)]?.id ?? '';
    return {
      id: this.s.nextOrderId++,
      characterId,
      requirements,
      rewardCoins: sum(rules.coinByLevel),
      rewardXp: sum(rules.xpByLevel),
      rewardStars: orderStars(rules, requirements),
    };
  }

  private placeNewItem(chainId: string, level: number, to: number, from: number | null): void {
    const item: ItemCell = { kind: 'item', id: this.s.nextId++, chainId, level };
    this.s.cells[to] = item;
    this.bus.emit('ItemSpawned', { item, to, from });
    this.checkChainMax(item);
  }

  private checkChainMax(item: ItemCell): void {
    if (item.level < this.chainMaxLevel(item.chainId)) return;
    if (this.s.maxedChains.includes(item.chainId)) return;
    this.s.maxedChains.push(item.chainId);
    this.bus.emit('ChainMaxReached', { chainId: item.chainId });
    const needed = this.content.chains.filter((c) => c.countsForFinal !== false);
    if (!this.s.finalUnlocked && needed.every((c) => this.s.maxedChains.includes(c.id))) {
      this.s.finalUnlocked = true;
      this.bus.emit('FinalUnlocked', {});
    }
  }

  /** Mark the final as unlocked regardless of progress (debug). */
  forceFinal(): void {
    if (this.s.finalUnlocked) return;
    this.s.finalUnlocked = true;
    this.bus.emit('FinalUnlocked', {});
  }

  private refreshEnergy(now: number): boolean {
    const e = this.s.energy;
    const max = this.content.config.energy.max;
    if (e.value >= max) {
      e.updatedAt = now;
      return false;
    }
    if (now < e.updatedAt) {
      e.updatedAt = now; // clock moved backwards
      return false;
    }
    const regen = this.content.config.energy.regenSeconds * 1000;
    const gain = Math.floor((now - e.updatedAt) / regen);
    if (gain <= 0) return false;
    e.value = Math.min(max, e.value + gain);
    e.updatedAt = e.value >= max ? now : e.updatedAt + gain * regen;
    return true;
  }

  private emitEnergy(now: number): void {
    this.bus.emit('EnergyChanged', {
      value: this.s.energy.value,
      max: this.content.config.energy.max,
      nextInMs: this.nextEnergyInMs(now),
    });
  }

  private nearestEmpty(origin: number): number | null {
    const cols = this.cols;
    const ox = origin % cols;
    const oy = Math.floor(origin / cols);
    let best: number | null = null;
    let bestD = Infinity;
    this.s.cells.forEach((_, i) => {
      if (!this.isFree(i)) return;
      const dx = (i % cols) - ox;
      const dy = Math.floor(i / cols) - oy;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** The last free cell in reading order: on the bottom row, with the other generators, if it can. */
  private lastEmpty(): number | null {
    for (let i = this.s.cells.length - 1; i >= 0; i--) if (this.isFree(i)) return i;
    return null;
  }

  /** Empty and not locked. */
  private isFree(i: number): boolean {
    return this.s.cells[i]?.kind === 'empty' && !this.lockAt(i);
  }

  private inBounds(i: number): boolean {
    return Number.isInteger(i) && i >= 0 && i < this.s.cells.length;
  }

  private chain(id: string): ChainDef {
    const c = this.chains.get(id);
    if (!c) throw new Error(`Unknown chain: ${id}`);
    return c;
  }
}
