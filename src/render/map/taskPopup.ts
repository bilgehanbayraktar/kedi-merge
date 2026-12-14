/** Asks before spending; says exactly what is missing when the player cannot pay yet. */
import type Phaser from 'phaser';
import type { AssetRegistry } from '../../assets/registry';
import type { Game } from '../../core/game';
import type { TaskDef } from '../../core/types';
import { COLORS } from '../theme';
import { Button } from '../ui/Button';
import { makeIcon } from '../ui/icon';
import { openModal, popupText } from '../ui/Popup';
import { makeText } from '../ui/text';
import type { UiState } from '../ui/UiState';
import { drawDecor } from './locationView';

export function taskPopup(
  scene: Phaser.Scene,
  ui: UiState,
  assets: AssetRegistry,
  game: Game,
  task: TaskDef,
  buy: () => void,
  warn: (message: string) => void,
): void {
  const box = openModal(scene, ui, { title: task.name, height: 560 });
  box.root.add(drawDecor(scene, assets, task, box.cx, box.top + 250, true));

  const bold = { fontSize: '32px', fontStyle: 'bold' };
  const y = box.top + 310;
  box.root.add([
    makeIcon(scene, assets, 'star', box.cx - 110, y, 52),
    makeText(scene, box.cx - 78, y, String(task.costStars), bold).setOrigin(0, 0.5),
    makeIcon(scene, assets, 'coin', box.cx + 30, y, 46),
    makeText(scene, box.cx + 60, y, String(task.costCoins), bold).setOrigin(0, 0.5),
  ]);

  const missing: string[] = [];
  if (game.stars < task.costStars) missing.push(`${task.costStars - game.stars} yıldız`);
  if (game.coins < task.costCoins) missing.push(`${task.costCoins - game.coins} coin`);
  popupText(
    scene,
    box,
    384,
    missing.length
      ? `${missing.join(' ve ')} daha gerekiyor.\nSipariş teslim ederek kazanırsın.`
      : 'Bunu yapmak istiyor musun?',
    26,
  );

  const buttonY = box.top + box.height - 72;
  const cancel = new Button(scene, box.cx - 125, buttonY, 215, 74, 'Vazgeç', box.close, {
    fill: COLORS.disabled,
    textColor: COLORS.text,
  });
  const confirm = new Button(
    scene,
    box.cx + 125,
    buttonY,
    215,
    74,
    'Yap',
    () => {
      box.close();
      buy();
    },
    { fill: COLORS.ready, onDisabled: () => warn(`${missing.join(' ve ')} daha gerekiyor!`) },
  ).setEnabled(missing.length === 0);
  box.root.add([cancel, confirm]);
}
