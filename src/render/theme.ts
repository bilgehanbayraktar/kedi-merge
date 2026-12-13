export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

export const LAYOUT = {
  gameWidth: GAME_WIDTH,
  hudY: 16,
  ordersY: 102,
  /** The board gets everything between the order cards and the info bar. */
  boardTop: 320,
  boardBottom: 1194,
  boardMargin: 12,
  infoY: 1204,
} as const;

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
