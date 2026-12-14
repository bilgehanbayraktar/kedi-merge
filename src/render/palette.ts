/**
 * Every colour of the interface, once for each theme. Sprites and painted backgrounds are never
 * recoloured; in the dark theme backgrounds and placeholders are only dimmed.
 * index.html repeats the two `bg` values (tested) to paint the page before the game loads.
 */
export type ThemeName = 'light' | 'dark';

/** Numbers are Phaser fill colours, strings are text colours. */
export interface Palette {
  /** Page behind the canvas. */
  bg: number;
  boardBg: number;
  tileA: number;
  tileB: number;
  tabActive: number;
  panel: number;
  panelStroke: number;
  text: string;
  /** Text on accent, ready and toast fills. */
  textLight: string;
  /** Dark strokes and fills of drawn icons. */
  ink: number;
  accent: number;
  accentDark: number;
  select: number;
  ready: number;
  disabled: number;
  shadow: number;
  star: number;
  badge: number;
  toastBg: number;
  lockCover: number;
  /** Fill of the white details drawn on coloured shapes (padlocks, rings). */
  paper: number;
  portrait: number;
  silhouette: number;
  sky: number;
  grass: number;
}

export const LIGHT: Palette = {
  bg: 0xfde7ef,
  boardBg: 0xf6cfdc,
  tileA: 0xfff4f8,
  tileB: 0xfbe3ec,
  tabActive: 0xfbe3ec,
  panel: 0xffffff,
  panelStroke: 0xe8a9bf,
  text: '#5a3a46',
  textLight: '#ffffff',
  ink: 0x5a3a46,
  accent: 0xe86a92,
  accentDark: 0xc24d73,
  select: 0xffc233,
  ready: 0x5bb97a,
  disabled: 0xcfc3c8,
  shadow: 0x8a4a62,
  star: 0xf7b32b,
  badge: 0xe5484d,
  toastBg: 0x3b2630,
  lockCover: 0x9c7c8a,
  paper: 0xffffff,
  portrait: 0xe8a9bf,
  silhouette: 0x5a3a46,
  sky: 0xd7ebe8,
  grass: 0xa9cf85,
};

/** Dusky plum pinks, the night version of the light theme; no pure black or white. */
export const DARK: Palette = {
  bg: 0x261820,
  boardBg: 0x311f2a,
  tileA: 0x49303d,
  tileB: 0x402a36,
  tabActive: 0x673d51,
  panel: 0x3a2531,
  panelStroke: 0x74465c,
  text: '#f6e8ed',
  textLight: '#fcf0f4',
  ink: 0x3a2531,
  accent: 0xac4269,
  accentDark: 0x87324f,
  select: 0xe0aa3c,
  ready: 0x2e7650,
  disabled: 0x5e4450,
  shadow: 0x10070c,
  star: 0xd9a233,
  badge: 0xd5484d,
  toastBg: 0x180d13,
  lockCover: 0x1f1118,
  paper: 0xdfd1d7,
  portrait: 0x7f4f68,
  silhouette: 0xf1e1e7,
  sky: 0x402b3a,
  grass: 0x3c4a37,
};

export const PALETTES: Record<ThemeName, Palette> = { light: LIGHT, dark: DARK };
