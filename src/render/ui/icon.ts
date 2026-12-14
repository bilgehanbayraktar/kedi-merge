import type Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../../assets/registry';
import { makeText } from './text';

const FALLBACK: Record<string, { color: number; letter: string }> = {
  coin: { color: 0xf2b632, letter: 'C' },
  energy: { color: 0x4fb3ff, letter: 'E' },
  xp: { color: 0xe86a92, letter: 'X' },
};

/** UI icon sprite, or a simple coloured disc with a letter. Both fill a `size` box. */
export function makeIcon(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  name: string,
  x: number,
  y: number,
  size: number,
): Phaser.GameObjects.Container {
  const box = scene.add.container(x, y);
  const key = assetKeys.ui(name);
  if (assets.has(key)) {
    box.add(scene.add.image(0, 0, key).setDisplaySize(size, size));
    return box;
  }
  const look = FALLBACK[name] ?? { color: 0x999999, letter: name.charAt(0).toUpperCase() };
  const disc = scene.add.circle(0, 0, size * 0.45, look.color);
  const letter = makeText(scene, 0, 0, look.letter, {
    fontSize: `${Math.round(size * 0.5)}px`,
    fontStyle: 'bold',
    color: '#ffffff',
  }).setOrigin(0.5);
  box.add([disc, letter]);
  return box;
}

/** Character portrait sprite, or a disc with the name's initial. */
export function makePortrait(
  scene: Phaser.Scene,
  assets: AssetRegistry,
  id: string,
  name: string,
  x: number,
  y: number,
  size: number,
): Phaser.GameObjects.Container {
  const box = scene.add.container(x, y);
  const key = assetKeys.char(id);
  if (assets.has(key)) {
    box.add(scene.add.image(0, 0, key).setDisplaySize(size, size));
    return box;
  }
  const disc = scene.add.circle(0, 0, size * 0.45, 0xe8a9bf);
  const initial = makeText(scene, 0, 0, name.charAt(0).toLocaleUpperCase('tr'), {
    fontSize: `${Math.round(size * 0.5)}px`,
    fontStyle: 'bold',
    color: '#ffffff',
  }).setOrigin(0.5);
  box.add([disc, initial]);
  return box;
}
