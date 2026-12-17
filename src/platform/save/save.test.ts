import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../core/eventBus';
import { Game } from '../../core/game';
import { mulberry32 } from '../../core/rng';
import { loadGameData } from '../../data';
import { decodeSave, encodeSave } from './codec';
import { migrate } from './migrations';
import { SaveSession, SAVE_DELAY_MS } from './session';
import { KEYS, SaveStore, type KeyValue } from './store';
import { DEFAULT_SETTINGS } from './types';
import { THEME_KEY } from '../theme';
import { SEASON_KEY } from '../season';

const { content } = loadGameData();

function memory(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

function newGame() {
  const bus = new EventBus();
  const game = Game.newGame(content, mulberry32(1), bus, 1000);
  return {
    bus,
    game,
    text: () => encodeSave(game.snapshot(), DEFAULT_SETTINGS, content.config.board),
  };
}

afterEach(() => vi.useRealTimers());

describe('save codec', () => {
  it('round-trips the whole game state', () => {
    const { game, text } = newGame();
    game.addCoins(42);
    const data = decodeSave(text(), content);
    expect(data.state).toEqual(game.snapshot());
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('refills energy for the time spent offline after loading', () => {
    const { game } = newGame();
    game.addEnergy(-10, 1000);
    const data = decodeSave(
      encodeSave(game.snapshot(), DEFAULT_SETTINGS, content.config.board),
      content,
    );
    const loaded = Game.fromState(content, mulberry32(2), new EventBus(), data.state);
    const regen = content.config.energy.regenSeconds * 1000;
    expect(loaded.getEnergy(1000 + regen * 3)).toBe(content.config.energy.max - 7);
  });

  it('rejects garbage and saves that no longer match the content', () => {
    const { text } = newGame();
    expect(() => decodeSave('nope', content)).toThrow();
    expect(() => decodeSave('{}', content)).toThrow(/saveVersion/);
    const broken = JSON.parse(text());
    broken.state.cells.pop();
    expect(() => decodeSave(JSON.stringify(broken), content)).toThrow(/board size/);
    const unknown = JSON.parse(text());
    unknown.state.cells[0] = { kind: 'item', id: 99, chainId: 'yok', level: 1 };
    expect(() => decodeSave(JSON.stringify(unknown), content)).toThrow(/unknown item/);
  });
});

describe('board resize', () => {
  const { cols, rows } = content.config.board;
  const gens = content.generators.map((g) => g.id);

  /** A version 1 save: 7x9, generators on the bottom row, `count` items from the top. */
  function oldSave(count: number) {
    const { game } = newGame();
    const state = game.snapshot();
    state.cells = Array.from({ length: 7 * 9 }, () => ({ kind: 'empty' }) as const);
    gens.forEach((generatorId, i) => {
      state.cells[8 * 7 + 1 + i] = { kind: 'generator', id: i + 1, generatorId };
    });
    for (let i = 0; i < count; i++)
      state.cells[i] = { kind: 'item', id: 100 + i, chainId: 'kedi', level: i === 0 ? 5 : 1 };
    return JSON.stringify({ saveVersion: 1, state, settings: DEFAULT_SETTINGS });
  }

  it('moves a 7x9 save onto the current board without losing anything', () => {
    const { state } = decodeSave(oldSave(8), content);
    expect(state.cells).toHaveLength(cols * rows);
    expect(state.cells.filter((c) => c.kind === 'item')).toHaveLength(8);
    const bottom = state.cells.slice(-cols).filter((c) => c.kind === 'generator');
    expect(bottom).toHaveLength(gens.length);
    expect(state.coins).toBe(0);
  });

  it('sells the lowest level items that no longer fit', () => {
    const free = cols * rows - gens.length;
    const { state } = decodeSave(oldSave(free + 3), content);
    const items = state.cells.filter((c) => c.kind === 'item');
    expect(items).toHaveLength(free);
    expect(items.some((c) => c.kind === 'item' && c.level === 5)).toBe(true);
    expect(state.coins).toBe(3 * (content.config.sellValues[0] ?? 0));
  });
});

describe('renamed order characters', () => {
  it('gives old or repeated characters a free one and keeps the order itself', () => {
    const { game } = newGame();
    const state = game.snapshot();
    const [a, b, c] = state.orders;
    a!.characterId = 'sevgilim';
    b!.characterId = 'domino';
    c!.characterId = 'domino';
    const loaded = decodeSave(
      encodeSave(state, DEFAULT_SETTINGS, content.config.board),
      content,
    ).state;
    expect(loaded.orders.map((o) => o.characterId)).toEqual(['ipek', 'domino', 'bilgehan']);
    expect(loaded.orders.map((o) => o.requirements)).toEqual(
      state.orders.map((o) => o.requirements),
    );
  });
});

describe('migrations', () => {
  it('runs every step in order up to the target', () => {
    const out = migrate(
      { saveVersion: 1, log: [] },
      {
        1: (s) => ({ ...s, log: [...(s.log as number[]), 1] }),
        2: (s) => ({ ...s, log: [...(s.log as number[]), 2] }),
      },
      3,
    );
    expect(out).toEqual({ saveVersion: 3, log: [1, 2] });
  });

  it('fails on a missing step or a newer save', () => {
    expect(() => migrate({ saveVersion: 1 }, {}, 2)).toThrow(/no migration/);
    expect(migrate({ saveVersion: 1 }).board).toEqual({ cols: 7, rows: 9 });
    expect(() => migrate({ saveVersion: 9 }, {}, 1)).toThrow(/newer/);
  });
});

describe('version 2 save (before Faz 5)', () => {
  function version2(levels: number[]) {
    const { game } = newGame();
    game.addCoins(70);
    const raw = JSON.parse(encodeSave(game.snapshot(), DEFAULT_SETTINGS, content.config.board)) as {
      saveVersion: number;
      state: Record<string, unknown>;
    };
    raw.saveVersion = 2;
    for (const key of [
      'stars',
      'completedTasks',
      'unlockedLocations',
      'unlockedCells',
      'ownedGenerators',
      'shopState',
    ])
      delete raw.state[key];
    const orders = raw.state.orders as Record<string, unknown>[];
    orders.forEach((o, i) => {
      delete o.rewardStars;
      o.requirements = [{ chainId: 'kedi', level: levels[i] }];
    });
    return JSON.stringify(raw);
  }

  it('keeps progress, adds empty map state and pays open orders like new ones', () => {
    const { state } = decodeSave(version2([2, 5, 7]), content);
    expect(state.coins).toBe(70);
    expect(state.stars).toBe(0);
    expect(state.completedTasks).toEqual([]);
    expect(state.unlockedCells).toEqual([]);
    expect(state.shopState).toEqual({ dailyGiftAt: null });
    expect(state.orders.map((o) => o.rewardStars)).toEqual([2, 4, 5]);
  });
});

describe('version 3 save (before the fireplace)', () => {
  /** Level 5, with a second cat bed from when the shop still sold extra generators. */
  function version3() {
    const { game } = newGame();
    game.addXp(content.config.xpThresholds[3]!, 1000);
    game.addCoins(400);
    game.addStars(7);
    const raw = JSON.parse(encodeSave(game.snapshot(), DEFAULT_SETTINGS, content.config.board)) as {
      saveVersion: number;
      state: Record<string, unknown> & { cells: unknown[]; nextId: number };
      settings: Record<string, unknown>;
    };
    raw.saveVersion = 3;
    delete raw.state.ownedGenerators;
    delete raw.settings.seenProducts;
    raw.state.cells[36] = {
      kind: 'generator',
      id: raw.state.nextId++,
      generatorId: 'kedi_yatagi',
    };
    return JSON.stringify(raw);
  }
  const load = (text: string) => {
    const data = decodeSave(text, content);
    return { data, game: Game.fromState(content, mulberry32(3), new EventBus(), data.state) };
  };
  const beds = (game: Game) =>
    game.cells.flatMap((c, i) =>
      c.kind === 'generator' && c.generatorId === 'kedi_yatagi' ? [i] : [],
    );

  it('keeps its progress and the extra generator, which still works', () => {
    const { data, game } = load(version3());
    expect(data.saveVersion).toBe(4);
    expect(data.settings.seenProducts).toEqual([]);
    expect([game.level, game.coins, game.stars]).toEqual([5, 400, 7]);
    expect(beds(game)).toHaveLength(2);
    expect(game.tapGenerator(36, 1000)).toBe('spawned');
  });

  it('raises the stars of open orders to the new rules, and never lowers them', () => {
    const raw = JSON.parse(version3()) as {
      state: { orders: { requirements: unknown; rewardStars: number }[] };
    };
    raw.state.orders.forEach((o, i) => {
      o.requirements = [{ chainId: 'kedi', level: 4 }];
      o.rewardStars = i === 0 ? 9 : 1;
    });
    const { game } = load(JSON.stringify(raw));
    expect(game.orders.map((o) => o.rewardStars)).toEqual([9, 4, 4]);
  });

  it('owns what is on the board, not the fireplace, and can buy that once', () => {
    const { game } = load(version3());
    expect(game.snapshot().ownedGenerators.sort()).toEqual([
      'buzdolabi',
      'kahve_makinesi',
      'kedi_yatagi',
      'priz',
    ]);
    expect(game.availableChains().map((c) => c.id)).not.toContain('yilbasi');
    expect(game.buyShopItem('somine', 1000)).toBe('ok');
    expect(game.availableChains().map((c) => c.id)).toContain('yilbasi');

    // Saved and loaded again: still there, still paid for.
    const again = load(encodeSave(game.snapshot(), DEFAULT_SETTINGS, content.config.board)).game;
    expect(again.snapshot()).toEqual(game.snapshot());
    expect(again.buyShopItem('somine', 1000)).toBe('owned');
    expect(again.coins).toBe(150);
  });
});

describe('save store', () => {
  it('keeps the previous good save as backup and falls back to it', () => {
    const storage = memory();
    const store = new SaveStore(storage, content);
    const { game, text } = newGame();
    store.save(text());
    game.addCoins(5);
    store.save(text());
    expect(store.load()?.state.coins).toBe(5);
    storage.data.set(KEYS.save, '{broken');
    expect(store.load()?.state.coins).toBe(0);
    expect(storage.data.get(KEYS.unreadable)).toBe('{broken');
  });

  it('starts fresh when both are broken, and survives a throwing storage', () => {
    const storage = memory();
    storage.data.set(KEYS.save, 'x');
    storage.data.set(KEYS.backup, 'y');
    expect(new SaveStore(storage, content).load()).toBeNull();
    const fail = () => {
      throw new Error('quota');
    };
    const bad = new SaveStore({ getItem: fail, setItem: fail, removeItem: fail }, content);
    expect(() => bad.save('x')).not.toThrow();
    expect(bad.load()).toBeNull();
    expect(() => bad.reset()).not.toThrow();
  });
});

describe('save session', () => {
  function session() {
    const storage = memory();
    const store = new SaveStore(storage, content);
    const g = newGame();
    const s = new SaveSession(store, content, () => g.game.snapshot(), DEFAULT_SETTINGS, g.bus);
    return { ...g, storage, store, s };
  }

  it('saves once, 500 ms after the last change', () => {
    vi.useFakeTimers();
    const { game, store, storage } = session();
    game.addCoins(1);
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1);
    game.addCoins(1);
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1);
    expect(storage.data.size).toBe(0);
    vi.advanceTimersByTime(1);
    expect(store.load()?.state.coins).toBe(2);
  });

  it('imports a valid save and ignores later autosaves', () => {
    vi.useFakeTimers();
    const { game, s, store } = session();
    const exported = s.exportText();
    game.addCoins(9);
    expect(s.importText('nonsense')).toBe(false);
    expect(s.importText(exported)).toBe(true);
    s.flush();
    vi.runAllTimers();
    expect(store.load()?.state.coins).toBe(0);
  });

  it('reset leaves nothing behind, even if an autosave was pending', () => {
    vi.useFakeTimers();
    const { game, s, storage } = session();
    s.flush();
    game.addCoins(1);
    s.reset();
    vi.runAllTimers();
    expect(storage.data.size).toBe(0);
  });
});

describe('hardening', () => {
  it('keeps every storage key under the app prefix', () => {
    for (const key of [...Object.values(KEYS), THEME_KEY, SEASON_KEY])
      expect(key.startsWith('kedi-merge:')).toBe(true);
  });

  it('stores an imported save without fields the schema does not know', () => {
    const { game, text } = newGame();
    const storage = memory();
    const session = new SaveSession(
      new SaveStore(storage, content),
      content,
      () => game.snapshot(),
      DEFAULT_SETTINGS,
      new EventBus(),
    );
    const tampered = JSON.parse(text()) as { state: Record<string, unknown> };
    tampered.state.note = '<img src=x onerror=alert(1)>';
    expect(session.importText(JSON.stringify(tampered))).toBe(true);
    expect(storage.data.get(KEYS.save)).not.toContain('onerror');
  });

  it('refuses an absurdly large import', () => {
    const { game, text } = newGame();
    const storage = memory();
    const session = new SaveSession(
      new SaveStore(storage, content),
      content,
      () => game.snapshot(),
      DEFAULT_SETTINGS,
      new EventBus(),
    );
    expect(session.importText(text() + ' '.repeat(10) + 'x'.repeat(200_000))).toBe(false);
  });
});
