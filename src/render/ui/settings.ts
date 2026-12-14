import type Phaser from 'phaser';
import type { Settings } from '../../platform/save/types';
import type { ThemePreference } from '../../platform/theme';
import { COLORS } from '../theme';
import { Button } from './Button';
import { openModal } from './Popup';
import { makeText } from './text';
import type { UiState } from './UiState';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Açık' },
  { value: 'dark', label: 'Koyu' },
  { value: 'auto', label: 'Otomatik' },
];
/** Height of the theme chooser above the other rows. */
const THEME_ROW = 130;

export interface SettingsActions {
  theme: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
  settings: () => Readonly<Settings>;
  toggle: (key: 'sound' | 'music') => void;
  exportSave: () => void;
  importSave: () => void;
  resetSave: () => void;
  /** Present once the final is unlocked. */
  showFinal: (() => void) | null;
  /** Development only; hidden gesture: the title tapped five times. */
  openDebug: (() => void) | null;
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
    height: 220 + THEME_ROW + rows.length * row,
    onTitleTap: () => {
      if (!actions.openDebug || ++taps < 5) return;
      box.close();
      actions.openDebug();
    },
  });
  const heading = makeText(
    scene,
    box.cx,
    box.top + 112,
    actions.theme === 'auto' ? 'Tema (cihaz ayarı)' : 'Tema',
    { fontSize: '26px', fontStyle: 'bold' },
  ).setOrigin(0.5);
  box.root.add(heading);
  THEMES.forEach((theme, i) => {
    const active = theme.value === actions.theme;
    box.root.add(
      new Button(
        scene,
        box.cx + (i - 1) * 164,
        box.top + 168,
        152,
        66,
        theme.label,
        () => {
          box.close();
          actions.setTheme(theme.value);
        },
        active ? { fontSize: 24 } : { fontSize: 24, fill: COLORS.disabled, textColor: COLORS.text },
      ),
    );
  });
  rows.forEach((entry, i) => {
    const button: Button = new Button(
      scene,
      box.cx,
      box.top + 135 + THEME_ROW + i * row,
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
      textColor: COLORS.text,
    }),
  );
}
