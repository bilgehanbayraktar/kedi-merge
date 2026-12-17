import { LIGHT, PALETTES, SEASONS, type Palette, type SeasonLook, type ThemeName } from './palette';

export const GAME_WIDTH = 720;
/** The canvas is at least this tall; taller phones get a taller canvas instead of letterboxing. */
export const MIN_GAME_HEIGHT = 1280;
export const MAX_GAME_HEIGHT = 1560;

export const TAB_HEIGHT = 96;
export const INFO_HEIGHT = 72;

function layoutFor(gameHeight: number) {
  const tabY = gameHeight - TAB_HEIGHT;
  const infoY = tabY - INFO_HEIGHT - 8;
  return {
    gameWidth: GAME_WIDTH,
    gameHeight,
    hudY: 16,
    ordersY: 102,
    /** The board gets everything between the order cards and the info bar. */
    boardTop: 358,
    boardBottom: infoY - 10,
    boardMargin: 12,
    infoY,
    tabY,
  };
}

/** Vertical layout of the current canvas. Set once at startup, before any scene exists. */
export const LAYOUT = layoutFor(MIN_GAME_HEIGHT);

/** Canvas height that matches the shape of the area it is shown in. */
export function gameHeightFor(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return MIN_GAME_HEIGHT;
  const wanted = Math.round((GAME_WIDTH * height) / width);
  return Math.min(MAX_GAME_HEIGHT, Math.max(MIN_GAME_HEIGHT, wanted));
}

export function setGameHeight(height: number): void {
  Object.assign(LAYOUT, layoutFor(height));
}

/** Design size item and generator art is drawn at; scaled to the board's cell size. */
export const ENTITY_SIZE = 96;

/** The active theme's colours. Scenes read them while drawing, so a redraw picks up a change. */
export const COLORS: Palette = { ...LIGHT };

/** How much the dark theme dims painted backgrounds and placeholder colours (0 in light). */
let dim = 0;

/** Decorations of the active season; null outside of one. */
let season: SeasonLook | null = null;

export function applyPalette(name: ThemeName, darkDim: number, seasonId: string | null): void {
  season = (seasonId && SEASONS[seasonId]?.[name]) || null;
  Object.assign(COLORS, season?.palette ?? PALETTES[name]);
  dim = name === 'dark' ? darkDim : 0;
}

export const backgroundDim = () => dim;
export const seasonLook = () => season;

/** A content or placeholder colour as the active theme shows it. */
export function shade(color: number): number {
  return dim ? darken(color, 1 - dim) : color;
}

export const FONT = '-apple-system, "SF Pro Rounded", "Helvetica Neue", system-ui, sans-serif';

export function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

/** factor 1 = same colour, 0 = black. */
export function darken(color: number, factor: number): number {
  const r = Math.round(((color >> 16) & 0xff) * factor);
  const g = Math.round(((color >> 8) & 0xff) * factor);
  const b = Math.round((color & 0xff) * factor);
  return (r << 16) | (g << 8) | b;
}
