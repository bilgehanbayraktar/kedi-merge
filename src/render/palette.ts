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
  /** Label of a disabled button. */
  disabledText: string;
  shadow: number;
  star: number;
  badge: number;
  toastBg: number;
  lockCover: number;
  /** Padlock and level on a locked cell. */
  lockText: string;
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
  disabledText: '#ffffff',
  shadow: 0x8a4a62,
  star: 0xf7b32b,
  badge: 0xe5484d,
  toastBg: 0x3b2630,
  lockCover: 0x9c7c8a,
  lockText: '#ffffff',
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
  disabledText: '#fcf0f4',
  shadow: 0x10070c,
  star: 0xd9a233,
  badge: 0xd5484d,
  toastBg: 0x180d13,
  lockCover: 0x1f1118,
  lockText: '#fcf0f4',
  paper: 0xdfd1d7,
  portrait: 0x7f4f68,
  silhouette: 0xf1e1e7,
  sky: 0x402b3a,
  grass: 0x3c4a37,
};

export const PALETTES: Record<ThemeName, Palette> = { light: LIGHT, dark: DARK };

/** What a season adds to a theme: its own palette and the colours of its decorations. */
export interface SeasonLook {
  palette: Palette;
  /** Snow lying in the cells, and the shade that sets it off from a pale tile. */
  snow: number;
  snowShade: number;
  /** Frozen cells, from the top to the bottom. */
  ice: [number, number];
  /** Light bulbs along the board, and their wire. */
  lights: number[];
  wire: number;
  /** Merge sparks. */
  sparks: number[];
  /** Falling flakes. */
  flake: number;
  /** Thin veil over painted backgrounds. */
  mist: { color: number; alpha: number };
}

const LIGHTS = [0xe5383b, 0x2fa85a, 0xffc52e, 0x3b8eea];

/** Ice blue and off-white with red and green accents. index.html repeats the `bg` values. */
export const SEASONS: Record<string, Record<ThemeName, SeasonLook>> = {
  yilbasi: {
    light: {
      palette: {
        ...LIGHT,
        bg: 0xe3eff6,
        boardBg: 0xb4d3e5,
        tileA: 0xfaf8f3,
        tileB: 0xd8eaf5,
        tabActive: 0xfbe1df,
        panelStroke: 0x9dc3da,
        text: '#1f3d52',
        ink: 0x1f3d52,
        accent: 0xc22f3c,
        accentDark: 0x96222e,
        ready: 0x25784a,
        disabled: 0xc9d8e1,
        disabledText: '#1f3d52',
        shadow: 0x3b6784,
        badge: 0xd1303a,
        toastBg: 0x17303f,
        lockCover: 0x8fbfdb,
        lockText: '#17384d',
        portrait: 0x9dc3da,
        silhouette: 0x1f3d52,
        sky: 0xd5eaee,
        grass: 0xb7c99b,
      },
      snow: 0xffffff,
      snowShade: 0xb3d1e3,
      ice: [0xc9e4f2, 0x8fbfdb],
      lights: LIGHTS,
      wire: 0x2f5a45,
      sparks: [0x8fd0f2, 0xffffff, 0xc9ebfb],
      flake: 0x9ccbe6,
      mist: { color: 0xd2e9f8, alpha: 0.3 },
    },
    dark: {
      palette: {
        ...DARK,
        bg: 0x111c28,
        boardBg: 0x1a2b3b,
        tileA: 0x36495a,
        tileB: 0x263d52,
        tabActive: 0x5a2933,
        panel: 0x1d2e3e,
        panelStroke: 0x46647c,
        text: '#eaf3f9',
        textLight: '#f3f8fb',
        ink: 0x1d2e3e,
        accent: 0xb5323f,
        accentDark: 0x8c2530,
        ready: 0x28744a,
        disabled: 0x43586a,
        disabledText: '#f3f8fb',
        shadow: 0x060c12,
        badge: 0xcb3a42,
        toastBg: 0x0c151e,
        lockCover: 0x2b4c65,
        lockText: '#f3f8fb',
        paper: 0xdbe8f0,
        portrait: 0x4d7590,
        silhouette: 0xe3eff6,
        sky: 0x8da2a8,
        grass: 0x6f7f5e,
      },
      snow: 0xc4dceb,
      snowShade: 0x1a2b3b,
      ice: [0x426f8c, 0x2b4c65],
      lights: LIGHTS,
      wire: 0x5f8a73,
      sparks: [0x8fd0f2, 0xeaf6fd, 0xb9e2f7],
      flake: 0xe8f4fb,
      mist: { color: 0x7fb2d6, alpha: 0.12 },
    },
  },
};
