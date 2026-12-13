import type Phaser from 'phaser';
import type { AssetRegistry } from '../../assets/registry';
import type { ShopItemDef } from '../../core/types';
import { COLORS } from '../theme';
import { Button } from './Button';
import { makeIcon } from './icon';
import { openModal, popupText } from './Popup';
import type { UiState } from './UiState';
import { makeText } from './text';

export function levelUpPopup(scene: Phaser.Scene, ui: UiState, level: number): void {
  const box = openModal(scene, ui, { title: `Seviye ${level}!`, height: 300 });
  popupText(scene, box, 130, 'Enerjin doldu.');
  box.root.add(new Button(scene, box.cx, box.top + 225, 260, 74, 'Harika!', box.close));
}

export function shopPopup(
  scene: Phaser.Scene,
  ui: UiState,
  assets: AssetRegistry,
  items: readonly ShopItemDef[],
  buy: (id: string) => void,
): void {
  const row = 90;
  const box = openModal(scene, ui, { title: 'Mağaza', height: 220 + items.length * row });
  const left = box.cx - box.width / 2;
  items.forEach((item, i) => {
    const y = box.top + 130 + i * row;
    const icon = makeIcon(scene, assets, item.effect.type, left + 56, y, 56);
    const name = makeText(scene, left + 100, y, item.name, {
      fontSize: '28px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    const price = new Button(scene, left + box.width - 100, y, 150, 64, `${item.cost} coin`, () =>
      buy(item.id),
    );
    box.root.add([icon, name, price]);
  });
  box.root.add(
    new Button(scene, box.cx, box.top + box.height - 58, 220, 68, 'Kapat', box.close, {
      fill: COLORS.disabled,
      textColor: '#5a3a46',
    }),
  );
}

/** The hidden ending. `imageKey` is an already loaded texture, when config.finalImage is set. */
export function finalPopup(
  scene: Phaser.Scene,
  ui: UiState,
  message: string,
  imageKey: string | null,
  onClose: () => void,
): void {
  const height = imageKey ? 900 : 520;
  const box = openModal(scene, ui, { title: '🎉 Gizli Final 🎉', width: 640, height });
  if (imageKey) {
    const image = scene.add.image(box.cx, box.top + 320, imageKey);
    image.setScale(Math.min(540 / image.width, 420 / image.height));
    box.root.add(image);
  }
  popupText(scene, box, imageKey ? 660 : 240, message, 34);
  const close = () => {
    box.close();
    onClose();
  };
  box.root.add(new Button(scene, box.cx, box.top + height - 70, 260, 74, 'Kapat', close));
}
