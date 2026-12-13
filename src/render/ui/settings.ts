import type Phaser from 'phaser';
import type { Settings } from '../../platform/save/types';
import { COLORS } from '../theme';
import { Button } from './Button';
import { openModal } from './Popup';
import type { UiState } from './UiState';

export interface SettingsActions {
  settings: () => Readonly<Settings>;
  toggle: (key: 'sound' | 'music') => void;
  exportSave: () => void;
  importSave: () => void;
  resetSave: () => void;
  /** Present once the final is unlocked. */
  showFinal: (() => void) | null;
  /** Hidden gesture: the title tapped five times. */
  openDebug: () => void;
}

export function settingsPopup(scene: Phaser.Scene, ui: UiState, actions: SettingsActions): void {
  const rows: { label: () => string; run: () => void; keepOpen?: boolean; danger?: boolean }[] = [
    {
      label: () => `Ses: ${actions.settings().sound ? 'Açık' : 'Kapalı'}`,
      run: () => actions.toggle('sound'),
      keepOpen: true,
    },
    {
      label: () => `Müzik: ${actions.settings().music ? 'Açık' : 'Kapalı'}`,
      run: () => actions.toggle('music'),
      keepOpen: true,
    },
    { label: () => 'Kaydı Dışa Aktar', run: actions.exportSave },
    { label: () => 'Kaydı İçe Aktar', run: actions.importSave },
    { label: () => 'Kaydı Sıfırla', run: actions.resetSave, danger: true },
  ];
  const { showFinal } = actions;
  if (showFinal) rows.push({ label: () => 'Final Mesajı', run: showFinal });

  const row = 88;
  let taps = 0;
  const box = openModal(scene, ui, {
    title: 'Ayarlar',
    height: 220 + rows.length * row,
    onTitleTap: () => {
      if (++taps < 5) return;
      box.close();
      actions.openDebug();
    },
  });
  rows.forEach((entry, i) => {
    const button: Button = new Button(
      scene,
      box.cx,
      box.top + 135 + i * row,
      400,
      70,
      entry.label(),
      () => {
        if (!entry.keepOpen) box.close();
        entry.run();
        if (entry.keepOpen) button.setLabel(entry.label());
      },
      entry.danger ? { fill: COLORS.accentDark } : {},
    );
    box.root.add(button);
  });
  box.root.add(
    new Button(scene, box.cx, box.top + box.height - 58, 220, 68, 'Kapat', box.close, {
      fill: COLORS.disabled,
      textColor: '#5a3a46',
    }),
  );
}
