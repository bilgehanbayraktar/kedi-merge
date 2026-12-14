import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data';
import { compareSlots, HUD_COVER, MAP_WIDTH, ROOM_HEIGHT, roomTop } from './layout';

describe('room layout', () => {
  it('centres the painting between the top bar and the tab bar', () => {
    for (const tabY of [1184, 1313, 1464]) {
      const top = roomTop(tabY);
      expect(Math.abs(top - HUD_COVER - (tabY - top - ROOM_HEIGHT))).toBeLessThanOrEqual(1);
      expect(top).toBeGreaterThanOrEqual(HUD_COVER);
    }
  });

  it('draws rugs first, then the walls, then what stands from back to front', () => {
    const slots = [
      { layer: 'floor' as const, y: 700 },
      { layer: 'wall' as const, y: 900 },
      { layer: 'floor' as const, y: 500 },
      { layer: 'ground' as const, y: 950 },
    ];
    expect(slots.sort(compareSlots).map((s) => s.y)).toEqual([950, 900, 500, 700]);
  });

  it('keeps every slot on its painting, with rugs and hanging things on their layers', () => {
    const { tasks } = loadGameData().content.map;
    for (const { slot } of tasks) {
      expect(slot.x).toBeGreaterThan(0);
      expect(slot.x).toBeLessThan(MAP_WIDTH);
      expect(slot.y).toBeGreaterThan(0);
      expect(slot.y).toBeLessThan(ROOM_HEIGHT);
    }
    const layer = (id: string) => tasks.find((t) => t.id === id)?.slot.layer;
    expect(layer('ev_hali')).toBe('ground');
    for (const id of ['kafe_tabela', 'bar_dart', 'bar_neon']) expect(layer(id)).toBe('wall');
  });
});
