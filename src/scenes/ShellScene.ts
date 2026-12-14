import Phaser from 'phaser';
import { addDebugButton, openDebugPanel } from '../debug/panel';
import { copyText, openTextDialog } from '../platform/textDialog';
import type { Tab } from '../render/nav';
import { finalPopup } from '../render/ui/dialogs';
import { Hud } from '../render/ui/Hud';
import { celebrationPopup, confirmPopup } from '../render/ui/Popup';
import { settingsPopup } from '../render/ui/settings';
import { TabBar } from '../render/ui/TabBar';
import { Toast } from '../render/ui/Toast';
import { getContext, type AppContext } from './context';

const FINAL_IMAGE = 'final:image';

/** Scenes that make up each tab. Shell stays on top of all of them. */
const TAB_SCENES: Record<Tab, readonly string[]> = {
  play: ['Game', 'UI'],
  map: ['Map'],
  shop: ['Shop'],
};

/** Always on screen: top bar, tab bar, toasts and every popup. Also switches tabs. */
export class ShellScene extends Phaser.Scene {
  private ctx!: AppContext;
  private hud!: Hud;
  private toast!: Toast;
  private pendingLevel: number | null = null;
  private pendingFinal = false;

  constructor() {
    super('Shell');
  }

  create(): void {
    this.ctx = getContext(this);
    this.createHud();
    new TabBar(this, this.ctx.assets, this.ctx.nav);
    this.ctx.nav.onChange((tab) => this.show(tab));
    this.watchProgress();
    this.keepTime();
    if (import.meta.env.DEV) addDebugButton(() => this.openDebug());
  }

  override update(): void {
    // Core events fire mid-operation; open popups once per frame instead.
    if (this.pendingLevel !== null) {
      celebrationPopup(this, this.ctx.ui, this.ctx.assets, {
        title: `Seviye ${this.pendingLevel}!`,
        message: 'Enerjin doldu.',
        icon: 'xp',
      });
      this.pendingLevel = null;
    }
    if (this.pendingFinal) {
      this.pendingFinal = false;
      this.showFinal();
    }
  }

  private show(tab: Tab): void {
    this.ctx.selection.set(null);
    for (const [name, keys] of Object.entries(TAB_SCENES)) {
      for (const key of keys) {
        if (name !== tab) {
          if (this.scene.isActive(key)) this.scene.sleep(key);
        } else if (this.scene.isSleeping(key)) this.scene.wake(key);
        else if (!this.scene.isActive(key)) this.scene.launch(key);
      }
    }
  }

  private createHud(): void {
    const { game, bus, config, assets, now } = this.ctx;
    this.hud = new Hud(
      this,
      assets,
      game,
      config.energy.max,
      now,
      () => this.openSettings(),
      config.features.map === true,
    );
    this.toast = new Toast(this);
    this.ctx.toast = (message) => this.toast.show(message);
    const refresh = () => this.hud.refresh();
    bus.on('CoinsChanged', refresh);
    bus.on('StarsChanged', refresh);
    bus.on('EnergyChanged', refresh);
    bus.on('XpGained', refresh);
    bus.on('LevelUp', refresh);
    bus.on('SpawnFailed', ({ reason }) => {
      this.toast.show(reason === 'no_energy' ? 'Enerjin bitti!' : 'Tahta dolu!');
    });
    // Keeps the countdown moving between regen events.
    this.time.addEvent({ delay: 1000, loop: true, callback: refresh });
  }

  /** Energy regen: ticks once a second on every tab, and right away when the app comes back. */
  private keepTime(): void {
    const tick = () => this.ctx.game.tick(this.ctx.now());
    this.time.addEvent({ delay: 1000, loop: true, callback: tick });
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onVisible));
  }

  private watchProgress(): void {
    const { bus, config, game, save } = this.ctx;
    if (config.finalImage) {
      this.load.image(FINAL_IMAGE, `${import.meta.env.BASE_URL}${config.finalImage}`);
      this.load.start();
    }
    bus.on('LevelUp', ({ level }) => {
      this.pendingLevel = level;
    });
    bus.on('FinalUnlocked', () => {
      this.pendingFinal = config.features.finalScreen === true;
    });
    // Unlocked earlier but the page was closed before the player saw it.
    if (game.finalUnlocked && !save.settings.finalSeen)
      this.pendingFinal = config.features.finalScreen === true;
  }

  private showFinal(): void {
    const { ui, config } = this.ctx;
    const image = this.textures.exists(FINAL_IMAGE) ? FINAL_IMAGE : null;
    finalPopup(this, ui, config.finalMessage, image, () => {
      this.ctx.save.updateSettings({ finalSeen: true });
    });
  }

  private openDebug(): void {
    const { game, ui, save, now } = this.ctx;
    openDebugPanel({
      game,
      now,
      resetSave: () => {
        save.reset();
        window.location.reload();
      },
      showFinal: () => this.showFinal(),
      onOpen: () => ui.openModal(),
      onClose: () => ui.closeModal(),
    });
  }

  private openSettings(): void {
    const { ui, save, audio, game, config } = this.ctx;
    if (ui.blocked) return;
    settingsPopup(this, ui, {
      settings: () => save.settings,
      toggle: (key) => {
        const on = !save.settings[key];
        save.updateSettings({ [key]: on });
        if (key === 'sound') audio.setSound(on);
        else audio.setMusic(on);
      },
      exportSave: () => this.exportSave(),
      importSave: () => this.importSave(),
      resetSave: () => void this.resetSave(),
      openDebug: () => this.openDebug(),
      showFinal: game.finalUnlocked && config.features.finalScreen ? () => this.showFinal() : null,
    });
  }

  private exportSave(): void {
    const { ui, save } = this.ctx;
    ui.openModal();
    openTextDialog({
      title: 'Kaydı Dışa Aktar',
      value: save.exportText(),
      readOnly: true,
      action: 'Kopyala',
      onAction: async (text) =>
        (await copyText(text)) ? 'Kopyalandı!' : 'Kopyalanamadı, metni elle seç.',
      onClose: () => ui.closeModal(),
    });
  }

  private importSave(): void {
    const { ui, save } = this.ctx;
    ui.openModal();
    openTextDialog({
      title: 'Kaydı İçe Aktar',
      value: '',
      readOnly: false,
      action: 'Yükle (mevcut oyun değişir)',
      onAction: (text) => {
        if (!save.importText(text)) return 'Bu metin geçerli bir kayıt değil.';
        window.location.reload();
        return 'Yükleniyor...';
      },
      onClose: () => ui.closeModal(),
    });
  }

  private async resetSave(): Promise<void> {
    const { ui, save } = this.ctx;
    const ok = await confirmPopup(this, ui, {
      title: 'Kayıt silinsin mi?',
      message: 'Tüm ilerleme silinecek. Bu geri alınamaz.',
      yes: 'Sıfırla',
    });
    if (!ok) return;
    save.reset();
    window.location.reload();
  }
}
