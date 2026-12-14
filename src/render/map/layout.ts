/** Map and location screen geometry. Phaser-free so it can be unit tested. */
import { LAYOUT, TAB_HEIGHT } from '../theme';

/** Size of the map painting; node and slot positions are given in these coordinates. */
export const MAP_WIDTH = 720;
export const MAP_HEIGHT = 1280;
/** Height the top bar covers. */
export const HUD_COVER = 104;
export const NODE_SIZE = 192;
/** Height of a location's background painting (as wide as the map). */
export const ROOM_HEIGHT = 960;

/** Screen y of a room painting: centred in what the top bar and the tab bar leave free. */
export function roomTop(tabY: number): number {
  return Math.round(HUD_COVER + (tabY - HUD_COVER - ROOM_HEIGHT) / 2);
}

const LAYER_ORDER = { ground: 0, wall: 1, floor: 2 };

/** Drawing order of decor: rugs, then what hangs on the walls, then what stands, back to front. */
export function compareSlots(
  a: { layer: keyof typeof LAYER_ORDER; y: number },
  b: { layer: keyof typeof LAYER_ORDER; y: number },
): number {
  return LAYER_ORDER[a.layer] - LAYER_ORDER[b.layer] || a.y - b.y;
}

/**
 * Camera scroll limits of the map. At `max` (where the map opens) the bottom of the painting sits
 * right above the tab bar; at `min` its top sits right below the top bar.
 */
export function mapScrollRange(viewHeight: number): { min: number; max: number } {
  const max = MAP_HEIGHT + TAB_HEIGHT - viewHeight;
  return { min: Math.min(-HUD_COVER, max), max };
}

/** Is a screen y inside the part of the screen that is not covered by the bars? */
export function isBetweenBars(y: number): boolean {
  return y > HUD_COVER && y < LAYOUT.tabY;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

/** Tap area of a map node, whose position is the bottom centre of its base. */
export function nodeRect(node: { x: number; y: number }): Rect {
  return {
    x: node.x - NODE_SIZE / 2,
    y: node.y - NODE_SIZE,
    width: NODE_SIZE,
    height: NODE_SIZE + 44,
  };
}
