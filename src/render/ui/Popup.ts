import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Button } from './Button';
import { Panel } from './Panel';
import type { UiState } from './UiState';
import { makeText } from './text';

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
    ui.openModal();
    const root = scene.add.container(0, 0).setDepth(1000);
    const blocker = scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.45)
      .setOrigin(0)
      .setInteractive();
    const w = 540;
    const h = 320;
    const panel = new Panel(scene, (GAME_WIDTH - w) / 2, (GAME_HEIGHT - h) / 2, w, h, {
      radius: 28,
    });
    const cx = GAME_WIDTH / 2;
    const top = (GAME_HEIGHT - h) / 2;
    const title = makeText(scene, cx, top + 56, opts.title, {
      fontSize: '36px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const msg = makeText(scene, cx, top + 135, opts.message, {
      fontSize: '28px',
      align: 'center',
      wordWrap: { width: w - 60 },
    }).setOrigin(0.5);

    const done = (result: boolean) => {
      root.destroy();
      ui.closeModal();
      resolve(result);
    };
    const no = new Button(
      scene,
      cx - 125,
      top + h - 62,
      215,
      74,
      opts.no ?? 'Vazgeç',
      () => done(false),
      {
        fill: COLORS.disabled,
        textColor: '#5a3a46',
      },
    );
    const yes = new Button(scene, cx + 125, top + h - 62, 215, 74, opts.yes ?? 'Tamam', () =>
      done(true),
    );
    root.add([blocker, panel, title, msg, no, yes]);
  });
}
