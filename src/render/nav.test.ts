import { describe, expect, it } from 'vitest';
import { availableTabs, Nav } from './nav';

describe('navigation', () => {
  it('shows only the tabs of enabled features', () => {
    expect(availableTabs({})).toEqual(['play']);
    expect(availableTabs({ shop: true })).toEqual(['play', 'shop']);
    expect(availableTabs({ shop: true, map: true })).toEqual(['play', 'map', 'shop']);
  });

  it('notifies once per real change and ignores missing tabs', () => {
    const nav = new Nav(['play', 'shop']);
    const seen: string[] = [];
    nav.onChange((t) => seen.push(t));
    nav.go('play');
    nav.go('map');
    nav.go('shop');
    nav.go('shop');
    nav.go('play');
    expect(seen).toEqual(['shop', 'play']);
  });
});
