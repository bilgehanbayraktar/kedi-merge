/** Phaser-free so it can be unit tested. */
export interface SpriteManifest {
  items: string[];
  generators: string[];
  ui: string[];
  characters: string[];
  map: string[];
  decor: string[];
  backgrounds: string[];
  /** Seasonal replacements by theme id, in the same folders. */
  themes: Record<string, Partial<SpriteSet>>;
}

type SpriteSet = Omit<SpriteManifest, 'themes'>;

export const assetKeys = {
  item: (chainId: string, level: number) => `item:${chainId}:${level}`,
  generator: (id: string) => `generator:${id}`,
  ui: (name: string) => `ui:${name}`,
  char: (id: string) => `char:${id}`,
  map: (id: string) => `map:${id}`,
  decor: (id: string) => `decor:${id}`,
  bg: (id: string) => `bg:${id}`,
};

export interface SpriteFile {
  key: string;
  /** The theme this file belongs to; undefined for the default sprites. */
  theme?: string;
  /** Path relative to the sprites folder. */
  path: string;
}

/** Convention: items/{chainId}_{level}.png, generators/{id}.png, ui/{name}.png, characters/{id}.png,
 * map/{id}.png, decor/{id}.png, backgrounds/{id}.png; the same again under themes/{themeId}/. */
export function filesFromManifest(m: Partial<SpriteManifest>): SpriteFile[] {
  const files = filesOf(m);
  for (const [theme, set] of Object.entries(m.themes ?? {}))
    for (const f of filesOf(set))
      files.push({ key: f.key, theme, path: `themes/${theme}/${f.path}` });
  return files;
}

function filesOf(m: Partial<SpriteSet>): SpriteFile[] {
  const files: SpriteFile[] = [];
  for (const name of m.items ?? []) {
    const match = /^(.+)_(\d+)$/.exec(name);
    if (match)
      files.push({
        key: assetKeys.item(match[1] as string, Number(match[2])),
        path: `items/${name}.png`,
      });
  }
  for (const n of m.generators ?? [])
    files.push({ key: assetKeys.generator(n), path: `generators/${n}.png` });
  for (const n of m.ui ?? []) files.push({ key: assetKeys.ui(n), path: `ui/${n}.png` });
  for (const n of m.characters ?? [])
    files.push({ key: assetKeys.char(n), path: `characters/${n}.png` });
  for (const n of m.map ?? []) files.push({ key: assetKeys.map(n), path: `map/${n}.png` });
  for (const n of m.decor ?? []) files.push({ key: assetKeys.decor(n), path: `decor/${n}.png` });
  for (const n of m.backgrounds ?? [])
    files.push({ key: assetKeys.bg(n), path: `backgrounds/${n}.png` });
  return files;
}

/** Name of the loaded texture behind a sprite file. */
export const textureKey = (f: Pick<SpriteFile, 'key' | 'theme'>) =>
  f.theme ? `theme/${f.theme}/${f.key}` : f.key;

/**
 * Which visual assets actually exist. Renderers ask for the texture of a key: the active theme's
 * version, else the default one, else null and they draw a placeholder.
 */
export class AssetRegistry {
  private textures = new Set<string>();
  private theme: string | null = null;

  add(key: string, theme?: string): void {
    this.textures.add(textureKey({ key, theme }));
  }
  setTheme(theme: string | null): void {
    this.theme = theme;
  }
  texture(key: string): string | null {
    const themed = this.theme && textureKey({ key, theme: this.theme });
    if (themed && this.textures.has(themed)) return themed;
    return this.textures.has(key) ? key : null;
  }
}
