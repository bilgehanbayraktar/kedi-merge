import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data';
import { HUD_COVER, MAP_HEIGHT, mapScrollRange, nodeRect, MAP_WIDTH } from './layout';

describe('map layout', () => {
  it('opens at the bottom and scrolls up until the top clears the top bar', () => {
    const { min, max } = mapScrollRange(1280);
    expect(max).toBe(96); // the painting ends where the tab bar starts
    expect(min).toBe(-HUD_COVER);
  });

  it('does not scroll when the whole painting fits between the bars', () => {
    const { min, max } = mapScrollRange(1558);
    expect(min).toBe(max);
    expect(MAP_HEIGHT - max).toBe(1558 - 96);
  });

  it('keeps every location node reachable and apart from the others', () => {
    const rects = loadGameData().content.map.locations.map((l) => nodeRect(l.node));
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(MAP_WIDTH);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height).toBeLessThanOrEqual(MAP_HEIGHT);
    }
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]!;
        const b = rects[j]!;
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart, `${i} and ${j}`).toBe(true);
      }
  });
});
