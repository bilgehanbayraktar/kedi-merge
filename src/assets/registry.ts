/** Phaser-free so it can be unit tested. */
export interface SpriteManifest {
  items: string[];
  generators: string[];
  ui: string[];
  characters: string[];
}

export const assetKeys = {
  item: (chainId: string, level: number) => `item:${chainId}:${level}`,
  generator: (id: string) => `generator:${id}`,
  ui: (name: string) => `ui:${name}`,
  char: (id: string) => `char:${id}`,
};

export interface SpriteFile {
  key: string;
  /** Path relative to the sprites folder. */
  path: string;
}

/** Convention: items/{chainId}_{level}.png, generators/{id}.png, ui/{name}.png, characters/{id}.png */
export function filesFromManifest(m: Partial<SpriteManifest>): SpriteFile[] {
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
  return files;
}

/** Which visual assets actually exist. Renderers ask this and fall back to placeholders. */
export class AssetRegistry {
  private keys = new Set<string>();
  add(key: string): void {
    this.keys.add(key);
  }
  has(key: string): boolean {
    return this.keys.has(key);
  }
}
