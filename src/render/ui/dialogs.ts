import type Phaser from 'phaser';
import { Button } from './Button';
import { openModal, popupText } from './Popup';
import type { UiState } from './UiState';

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
