import Phaser from 'phaser';
import { AssetRegistry, filesFromManifest, textureKey, type SpriteManifest } from './registry';

/**
 * Single place that loads sprites. Missing manifest or files never throw: they just stay
 * out of the registry and renderers draw placeholders. A sprite atlas path can be added here later.
 */
export class AssetLoader {
  static async load(scene: Phaser.Scene): Promise<AssetRegistry> {
    const registry = new AssetRegistry();
    const base = `${import.meta.env.BASE_URL}sprites/`;

    let manifest: Partial<SpriteManifest> = {};
    try {
      const res = await fetch(`${base}manifest.json`);
      if (res.ok) manifest = (await res.json()) as Partial<SpriteManifest>;
    } catch {
      /* offline without cache or no manifest: placeholders only */
    }

    const files = filesFromManifest(manifest);
    if (files.length === 0) return registry;

    await new Promise<void>((resolve) => {
      for (const f of files) scene.load.image(textureKey(f), `${base}${f.path}`);
      scene.load.once('complete', () => resolve());
      scene.load.on('loaderror', () => {
        /* ignore, handled by textures.exists below */
      });
      scene.load.start();
    });

    for (const f of files) {
      const texture = textureKey(f);
      if (!scene.textures.exists(texture)) continue;
      // Backgrounds are paintings, and icons are drawn far below their size: nearest scaling
      // would make both jagged.
      if (f.key.startsWith('bg:') || f.key.startsWith('ui:'))
        scene.textures.get(texture).setFilter(Phaser.Textures.FilterMode.LINEAR);
      registry.add(f.key, f.theme);
    }
    return registry;
  }
}
