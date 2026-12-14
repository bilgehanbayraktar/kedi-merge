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

/** Soft navy and charcoal with off-white text; no pure black or white. */
export const DARK: Palette = {
  bg: 0x1b1d2b,
  boardBg: 0x232638,
  tileA: 0x353a52,
  tileB: 0x2e3248,
  tabActive: 0x474c70,
  panel: 0x2a2d41,
  panelStroke: 0x4c5172,
  text: '#ede8e3',
  textLight: '#f5f1ec',
  ink: 0x2a2d41,
  accent: 0xac4269,
  accentDark: 0x87324f,
  select: 0xe0aa3c,
  ready: 0x2e7650,
  disabled: 0x474b63,
  shadow: 0x08090e,
  star: 0xd9a233,
  badge: 0xd5484d,
  toastBg: 0x10111a,
  lockCover: 0x141521,
  paper: 0xd9d4cf,
  portrait: 0x7b526c,
  silhouette: 0xede8e3,
  sky: 0x2b3a47,
  grass: 0x3c4a37,
};

export const PALETTES: Record<ThemeName, Palette> = { light: LIGHT, dark: DARK };
