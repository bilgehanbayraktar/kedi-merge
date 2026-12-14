import Phaser from 'phaser';
import { COLORS, FONT } from '../theme';

/**
 * Text that stays smooth even with pixelArt:true (which would otherwise render text with nearest
 * filtering and look jagged when the canvas is downscaled on a phone).
 */
export function makeText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, text, { fontFamily: FONT, color: COLORS.text, ...style });
  t.setResolution(2);
  t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return t;
}
