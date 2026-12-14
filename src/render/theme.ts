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

export const COLORS = {
  bg: 0xfde7ef,
  boardBg: 0xf6cfdc,
  tileA: 0xfff4f8,
  tileB: 0xfbe3ec,
  panel: 0xffffff,
  panelStroke: 0xe8a9bf,
  text: '#5a3a46',
  textLight: '#ffffff',
  accent: 0xe86a92,
  accentDark: 0xc24d73,
  select: 0xffc233,
  ready: 0x5bb97a,
  disabled: 0xcfc3c8,
  shadow: 0x8a4a62,
  star: 0xf7b32b,
  badge: 0xe5484d,
} as const;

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
