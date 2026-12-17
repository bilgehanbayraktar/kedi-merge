import { describe, expect, it } from 'vitest';
import { loadGameData, rawContent } from './index';
import { ContentError, validateContent, type RawContent } from './schema';

const fresh = (): RawContent => JSON.parse(JSON.stringify(rawContent)) as RawContent;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const any = (v: unknown) => v as any;

function problems(mutate: (r: RawContent) => void): string[] {
  const r = fresh();
  mutate(r);
  try {
    validateContent(r);
  } catch (e) {
    expect(e).toBeInstanceOf(ContentError);
    return (e as ContentError).problems;
  }
  throw new Error('expected validation to fail');
}

describe('bundled content', () => {
  it('validates', () => {
    const { content } = loadGameData();
    expect(content.chains.map((c) => c.id)).toEqual(['kedi', 'latte', 'bira', 'iqos', 'yilbasi']);
    expect(content.generators).toHaveLength(5);
    expect(content.chains.map((c) => c.levels.length)).toEqual([7, 7, 7, 7, 7]);
  });

  it('calls the cat Şanti', () => {
    const { chains } = loadGameData().content;
    expect(chains.find((c) => c.id === 'kedi')?.levels).toEqual([
      'İplik Yumağı',
      'Oyuncak Fare',
      'Yavru Şanti',
      'Şanti',
      'Tombul Şanti',
      'Şişko Şanti',
      'Tanrı Şanti',
    ]);
  });

  it('keeps the final to the four original chains', () => {
    const { chains } = loadGameData().content;
    expect(chains.filter((c) => c.countsForFinal).map((c) => c.id)).toEqual([
      'kedi',
      'latte',
      'bira',
      'iqos',
    ]);
  });

  it('sells the fireplace from level 3, and the game does not start with it', () => {
    const { content } = loadGameData();
    const sold = content.shop.filter((s) => s.type === 'generator');
    expect(sold).toHaveLength(1);
    expect(sold[0]).toMatchObject({
      tab: 'resources',
      requiresLevel: 3,
      payload: { generatorId: 'somine' },
    });
    expect(content.generators.find((g) => g.id === 'somine')?.chainId).toBe('yilbasi');
    expect(content.config.start.generators.map((g) => g.generatorId)).not.toContain('somine');
  });

  it('every generator targets an existing chain', () => {
    const { content } = loadGameData();
    const ids = new Set(content.chains.map((c) => c.id));
    for (const g of content.generators) expect(ids.has(g.chainId)).toBe(true);
  });
});

describe('validation errors', () => {
  it('reports schema problems with file and path', () => {
    const p = problems((r) => (any(r.chains)[0].color = 'red'));
    expect(p[0]).toMatch(/^chains\.json: 0\.color:/);
  });

  it('reports a wrong type in config', () => {
    const p = problems((r) => (any(r.config).energy.max = 'many'));
    expect(p.some((x) => x.startsWith('config.json: energy.max'))).toBe(true);
  });

  it('collects problems from several files at once', () => {
    const p = problems((r) => {
      any(r.chains)[0].color = 'red';
      any(r.shop)[0].price = -1;
    });
    expect(p.some((x) => x.startsWith('chains.json'))).toBe(true);
    expect(p.some((x) => x.startsWith('shop.json'))).toBe(true);
  });

  it('rejects unknown chain / generator references', () => {
    expect(problems((r) => (any(r.generators)[0].chainId = 'yok'))[0]).toMatch(
      /unknown chain "yok"/,
    );
    expect(problems((r) => (any(r.config).start.generators[0].generatorId = 'yok'))[0]).toMatch(
      /unknown generator "yok"/,
    );
  });

  it('rejects spawn levels beyond the chain max', () => {
    const p = problems((r) => any(r.generators)[0].spawnTable.push({ level: 99, weight: 1 }));
    expect(p[0]).toMatch(/exceeds max level/);
  });

  it('rejects a weight for a chain that does not exist and a final nobody can reach', () => {
    expect(problems((r) => (any(r.orders).chainWeights = { yok: 1 }))[0]).toMatch(
      /chainWeights: unknown chain "yok"/,
    );
    expect(
      problems((r) =>
        any(r.chains).forEach((c: object) => Object.assign(c, { countsForFinal: false })),
      )[0],
    ).toMatch(/must count for the final/);
  });

  it('rejects duplicate ids', () => {
    const p = problems((r) => (any(r.chains)[1].id = 'kedi'));
    expect(p.some((x) => x.includes('duplicate id "kedi"'))).toBe(true);
  });

  it('rejects start layouts outside the board or overlapping', () => {
    expect(problems((r) => (any(r.config).start.items[0].col = 50))[0]).toMatch(/outside/);
    expect(
      problems((r) => {
        const s = any(r.config).start;
        s.items[0].col = s.generators[0].col;
        s.items[0].row = s.generators[0].row;
      })[0],
    ).toMatch(/used twice/);
  });

  it.each([
    [6, 7],
    [5, 6],
    [7, 9],
  ])('the start layout fits a %ix%i board, generators on the bottom row', (cols, rows) => {
    const r = structuredClone(rawContent);
    any(r.config).board = { cols, rows };
    const { start } = validateContent(r).config;
    for (const g of start.generators) expect(g.row).toBe(rows - 1);
    for (const p of [...start.generators, ...start.items]) {
      expect(p.col).toBeGreaterThanOrEqual(0);
      expect(p.col).toBeLessThan(cols);
      expect(p.row).toBeGreaterThanOrEqual(0);
      expect(p.row).toBeLessThan(rows);
    }
  });

  it('needs a different character for every order slot', () => {
    expect(problems((r) => any(r.orders).characters.pop())[0]).toMatch(/at least 3/);
  });

  it('rejects reward / sell tables shorter than the longest chain', () => {
    expect(problems((r) => any(r.orders).coinByLevel.pop())[0]).toMatch(/coinByLevel/);
    expect(problems((r) => any(r.config).sellValues.pop())[0]).toMatch(/sellValues/);
  });

  it('rejects non-increasing xp thresholds and inverted order rules', () => {
    expect(problems((r) => (any(r.config).xpThresholds[2] = 1))[0]).toMatch(/strictly increasing/);
    expect(
      problems((r) => {
        any(r.orders).levelRules[0].minItemLevel = 5;
        any(r.orders).levelRules[0].maxItemLevel = 1;
      })[0],
    ).toMatch(/minItemLevel > maxItemLevel/);
  });

  it('rejects an unknown animator and a missing root file', () => {
    expect(problems((r) => (any(r.config).animator.type = 'fancy'))[0]).toMatch(/animator\.type/);
    expect(problems((r) => delete any(r.config).animator.durations.mergePop)[0]).toMatch(
      /mergePop/,
    );
    const p = problems((r) => (r.orders = undefined));
    expect(p[0]).toMatch(/^orders\.json/);
  });
});

describe('map.json checks', () => {
  it('has the four locations with five tasks each', () => {
    const { map } = loadGameData().content;
    expect(map.locations.map((l) => l.id)).toEqual(['ev', 'kafe', 'bar', 'balkon']);
    for (const l of map.locations) {
      const tasks = map.tasks.filter((t) => t.locationId === l.id);
      expect(tasks).toHaveLength(5);
      for (const t of tasks) {
        expect(t.id.startsWith(`${l.id}_`)).toBe(true);
        expect(t.decorId).toBe(t.id);
      }
    }
  });

  it('reports broken references and unreachable locations', () => {
    const p = problems((r) => {
      any(r.map).tasks[0].locationId = 'uzay';
      any(r.map).locations[3].unlockLevel = 99;
      any(r.map).tasks[1].id = any(r.map).tasks[2].id;
    });
    expect(p.join('\n')).toMatch(/unknown location "uzay"/);
    expect(p.join('\n')).toMatch(/above the highest player level/);
    expect(p.join('\n')).toMatch(/map\.json tasks: duplicate id/);
  });
});

describe('locked cells', () => {
  const on = () => {
    const raw = fresh();
    any(raw.config).features.lockedCells = true;
    return validateContent(raw).content.config.board.lockedCells ?? [];
  };

  it('locks ten cells of the top rows, pricier the later they open', () => {
    const locks = on();
    expect(locks).toHaveLength(10);
    for (const l of locks) expect(l.cell[1]).toBeLessThan(3);
    const byLevel = [...locks].sort((a, b) => a.unlockLevel - b.unlockLevel);
    for (let i = 1; i < byLevel.length; i++)
      expect(byLevel[i]!.coinCost).toBeGreaterThanOrEqual(byLevel[i - 1]!.coinCost);
  });

  it('hides the locks from the game while the feature is off', () => {
    const raw = fresh();
    any(raw.config).features.lockedCells = false;
    expect(validateContent(raw).content.config.board.lockedCells).toEqual([]);
  });

  it('rejects locks outside the board or on the start layout', () => {
    const p = problems((r) => {
      any(r.config).board.lockedCells[0].cell = [9, 0];
      any(r.config).board.lockedCells[1].cell = [1, 1];
    });
    expect(p.join('\n')).toMatch(/outside the board/);
    expect(p.join('\n')).toMatch(/used by the start layout/);
  });
});

describe('shop.json checks', () => {
  it('offers only the energy packs while the new shop is off', () => {
    const raw = fresh();
    any(raw.config).features.shopV2 = false;
    expect(validateContent(raw).content.shop.map((s) => s.id)).toEqual(['energy50', 'energy150']);
  });

  it('rejects unknown types, free goods and impossible pack levels', () => {
    expect(problems((r) => (any(r.shop)[0].type = 'loot'))[0]).toMatch(/^shop\.json/);
    expect(problems((r) => (any(r.shop)[0].price = 0)).join()).toMatch(/price: must be positive/);
    expect(problems((r) => (any(r.shop)[2].payload.levels[0].level = 9)).join()).toMatch(
      /shortest chain/,
    );
  });

  it('rejects a generator for sale that does not exist or is there from the start', () => {
    const sell = (generatorId: string) =>
      problems((r) => {
        any(r.shop).find((s: { type: string }) => s.type === 'generator').payload = { generatorId };
      }).join();
    expect(sell('yok')).toMatch(/unknown generator "yok"/);
    expect(sell('priz')).toMatch(/already starts with "priz"/);
  });
});
