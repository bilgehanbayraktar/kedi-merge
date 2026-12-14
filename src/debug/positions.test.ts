import { describe, expect, it } from 'vitest';
import { loadGameData } from '../data';
import { positionsJson } from './positions';

describe('position export', () => {
  it('lists every node and slot with whole coordinates', () => {
    const { map } = JSON.parse(JSON.stringify(loadGameData().content)) as ReturnType<
      typeof loadGameData
    >['content'];
    map.locations[0]!.node.x = 100.6;
    const out = JSON.parse(positionsJson(map)) as {
      nodes: Record<string, { x: number; y: number }>;
      slots: Record<string, unknown>;
    };
    expect(out.nodes.ev!.x).toBe(101);
    expect(Object.keys(out.nodes)).toHaveLength(map.locations.length);
    expect(Object.keys(out.slots)).toHaveLength(map.tasks.length);
  });
});
