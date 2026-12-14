import type Phaser from 'phaser';

export interface Span {
  left: number;
  right: number;
  /** Texture width the other two are measured in. */
  width: number;
}

const cache = new Map<string, Span>();

/** Horizontal extent of the painted pixels of a texture. */
export function opaqueSpan(scene: Phaser.Scene, key: string): Span {
  const known = cache.get(key);
  if (known) return known;
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const { width, height } = source;
  let left: number = width;
  let right = 0;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (g) {
    g.drawImage(source, 0, 0);
    const { data } = g.getImageData(0, 0, width, height);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i]! < 128) continue;
      const x = (i >> 2) % width;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
    }
  }
  const span = right > left ? { left, right, width } : { left: 0, right: width, width };
  cache.set(key, span);
  return span;
}
