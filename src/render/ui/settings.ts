import type Phaser from 'phaser';
import type { Settings } from '../../platform/save/types';
import type { SeasonPreference } from '../../platform/season';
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
const SEASONS: { value: SeasonPreference; label: string }[] = [
  { value: 'auto', label: 'Otomatik' },
  { value: 'on', label: 'Açık' },
  { value: 'off', label: 'Kapalı' },
];
/** Height of one chooser (theme, season) above the other rows. */
const CHOOSER = 124;

export interface SettingsActions {
  theme: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
  season: SeasonPreference;
  setSeason: (preference: SeasonPreference) => void;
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
    height: 220 + CHOOSER * 2 + rows.length * row,
    onTitleTap: () => {
      if (!actions.openDebug || ++taps < 5) return;
      box.close();
      actions.openDebug();
    },
  });
  /** A heading over three buttons, the current choice highlighted. */
  const chooser = <T extends string>(
    y: number,
    title: string,
    options: { value: T; label: string }[],
    current: T,
    choose: (value: T) => void,
  ) => {
    box.root.add(
      makeText(scene, box.cx, y, title, { fontSize: '26px', fontStyle: 'bold' }).setOrigin(0.5),
    );
    options.forEach(({ value, label }, i) => {
      const run = () => {
        box.close();
        choose(value);
      };
      const look =
        value === current
          ? { fontSize: 24 }
          : { fontSize: 24, fill: COLORS.disabled, textColor: COLORS.text };
      box.root.add(new Button(scene, box.cx + (i - 1) * 164, y + 54, 152, 66, label, run, look));
    });
  };
  const themeTitle = actions.theme === 'auto' ? 'Tema (cihaz ayarı)' : 'Tema';
  chooser(box.top + 112, themeTitle, THEMES, actions.theme, actions.setTheme);
  chooser(box.top + 112 + CHOOSER, 'Sezon teması', SEASONS, actions.season, actions.setSeason);
  rows.forEach((entry, i) => {
    const button: Button = new Button(
      scene,
      box.cx,
      box.top + 135 + CHOOSER * 2 + i * row,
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
