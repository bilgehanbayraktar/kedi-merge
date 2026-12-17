import type Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../../assets/registry';
import { upper } from '../format';
import { COLORS, shade } from '../theme';
import { makeText } from './text';

const FALLBACK: Record<string, { color: number; letter: string }> = {
  coin: { color: 0xf2b632, letter: 'C' },
  energy: { color: 0x4fb3ff, letter: 'E' },
  xp: { color: 0xe86a92, letter: 'X' },
  star: { color: 0xf7b32b, letter: '★' },
  key: { color: 0xb08968, letter: 'K' },
  gift: { color: 0x9b72cf, letter: '♥' },
  tab_oyun: { color: 0x5bb97a, letter: '▦' },
  tab_harita: { color: 0x4f9dd9, letter: '⚑' },
  energy_pack_s: { color: 0x4fb3ff, letter: 'E' },
  energy_pack_l: { color: 0x2f7fd6, letter: 'E+' },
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
  const key = assets.texture(assetKeys.ui(name));
  if (key) {
    box.add(scene.add.image(0, 0, key).setDisplaySize(size, size));
    return box;
  }
  const look = FALLBACK[name] ?? { color: 0x999999, letter: upper(name.charAt(0)) };
  const disc = scene.add.circle(0, 0, size * 0.45, shade(look.color));
  const letter = makeText(scene, 0, 0, look.letter, {
    fontSize: `${Math.round(size * 0.5)}px`,
    fontStyle: 'bold',
    color: COLORS.textLight,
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
  const key = assets.texture(assetKeys.char(id));
  if (key) {
    box.add(scene.add.image(0, 0, key).setDisplaySize(size, size));
    return box;
  }
  const disc = scene.add.circle(0, 0, size * 0.45, COLORS.portrait);
  const initial = makeText(scene, 0, 0, upper(name.charAt(0)), {
    fontSize: `${Math.round(size * 0.5)}px`,
    fontStyle: 'bold',
    color: COLORS.textLight,
  }).setOrigin(0.5);
  box.add([disc, initial]);
  return box;
}
