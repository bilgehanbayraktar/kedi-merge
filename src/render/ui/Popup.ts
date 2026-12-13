import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Button } from './Button';
import { Panel } from './Panel';
import type { UiState } from './UiState';
import { makeText } from './text';

export interface ModalBox {
  /** Container that owns every popup object; add content here (screen coordinates). */
  root: Phaser.GameObjects.Container;
  cx: number;
  top: number;
  width: number;
  height: number;
  close: () => void;
}

/** Dimmed blocker + centred panel with a title. The board ignores input while it is open. */
export function openModal(
  scene: Phaser.Scene,
  ui: UiState,
  opts: { title: string; width?: number; height: number; onTitleTap?: () => void },
): ModalBox {
  ui.openModal();
  const width = opts.width ?? 560;
  const { height } = opts;
  const root = scene.add.container(0, 0).setDepth(1000);
  const blocker = scene.add
    .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.45)
    .setOrigin(0)
    .setInteractive();
  const top = (GAME_HEIGHT - height) / 2;
  const panel = new Panel(scene, (GAME_WIDTH - width) / 2, top, width, height, { radius: 28 });
  const cx = GAME_WIDTH / 2;
  const title = makeText(scene, cx, top + 52, opts.title, {
    fontSize: '36px',
    fontStyle: 'bold',
  }).setOrigin(0.5);
  if (opts.onTitleTap) title.setInteractive().on('pointerup', opts.onTitleTap);
  root.add([blocker, panel, title]);
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    root.destroy();
    ui.closeModal();
  };
  return { root, cx, top, width, height, close };
}

export function popupText(
  scene: Phaser.Scene,
  box: ModalBox,
  y: number,
  text: string,
  size = 28,
): Phaser.GameObjects.Text {
  const t = makeText(scene, box.cx, box.top + y, text, {
    fontSize: `${size}px`,
    align: 'center',
    wordWrap: { width: box.width - 60 },
  }).setOrigin(0.5);
  box.root.add(t);
  return t;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  yes?: string;
  no?: string;
}

/** Modal yes/no popup. Resolves true on confirm, false on cancel. */
export function confirmPopup(
  scene: Phaser.Scene,
  ui: UiState,
  opts: ConfirmOptions,
): Promise<boolean> {
  return new Promise((resolve) => {
    const box = openModal(scene, ui, { title: opts.title, height: 320 });
    popupText(scene, box, 135, opts.message);
    const done = (result: boolean) => {
      box.close();
      resolve(result);
    };
    const y = box.top + box.height - 62;
    const no = new Button(scene, box.cx - 125, y, 215, 74, opts.no ?? 'Vazgeç', () => done(false), {
      fill: COLORS.disabled,
      textColor: '#5a3a46',
    });
    const yes = new Button(scene, box.cx + 125, y, 215, 74, opts.yes ?? 'Tamam', () => done(true));
    box.root.add([no, yes]);
  });
}
