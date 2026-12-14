import { addDebugButton, openDebugPanel } from '../debug/panel';
import { copyText, openTextDialog } from '../platform/textDialog';
import type { ThemePreference } from '../platform/theme';
import type { Tab } from '../render/nav';
import { finalPopup } from '../render/ui/dialogs';
import { Hud } from '../render/ui/Hud';
import { celebrationPopup, confirmPopup } from '../render/ui/Popup';
import { settingsPopup } from '../render/ui/settings';
import { TabBar } from '../render/ui/TabBar';
import { Toast } from '../render/ui/Toast';
import { AppScene } from './AppScene';

const FINAL_IMAGE = 'final:image';

/** Scenes that make up each tab. Shell stays on top of all of them. */
const TAB_SCENES: Record<Tab, readonly string[]> = {
  play: ['Game', 'UI'],
  map: ['Map'],
  shop: ['Shop'],
};

/** Always on screen: top bar, tab bar, toasts and every popup. Also switches tabs. */
export class ShellScene extends AppScene {
  private hud!: Hud;
  private toast!: Toast;
  private tabBar!: TabBar;
  /** Popups waiting their turn; one shows whenever nothing else is open. */
  private queue: (() => void)[] = [];
  private badgesDirty = true;

  constructor() {
    super('Shell');
  }

  create(): void {
    this.createHud();
    this.tabBar = new TabBar(this, this.ctx.assets, this.ctx.nav);
    this.own(this.ctx.nav.onChange((tab) => this.show(tab)));
    this.badgesDirty = true;
    this.watchProgress();
    this.keepTime();
    this.watchGift();
    if (import.meta.env.DEV) this.own(addDebugButton(() => this.openDebug()));
    // Restarted (theme change): show the same tab and settings again.
    if (this.ctx.nav.tab !== 'play') this.show(this.ctx.nav.tab);
    if (this.ctx.reopenSettings) {
      this.ctx.reopenSettings = false;
      this.openSettings();
    }
  }

  override update(): void {
    // Core events fire mid-operation; react once per frame instead.
    if (this.badgesDirty) {
      this.badgesDirty = false;
      this.tabBar.setBadge('map', this.ctx.game.map.hasAffordableTask());
    }
    if (!this.ctx.ui.blocked) this.queue.shift()?.();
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
    const { game, config, assets, now } = this.ctx;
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
    this.listen('CoinsChanged', refresh);
    this.listen('StarsChanged', refresh);
    this.listen('EnergyChanged', refresh);
    this.listen('XpGained', refresh);
    this.listen('LevelUp', refresh);
    this.listen('SpawnFailed', ({ reason }) => {
      this.toast.show(reason === 'no_energy' ? 'Enerjin bitti!' : 'Tahta dolu!');
    });
    // Keeps the countdown moving between regen events.
    this.time.addEvent({ delay: 1000, loop: true, callback: refresh });
  }

  /** A dot on the shop tab while the daily gift waits. */
  private watchGift(): void {
    const { game, now } = this.ctx;
    const gift = game.content.shop.find((s) => s.type === 'dailyGift');
    if (!gift) return;
    const check = () => this.tabBar.setBadge('shop', game.shopStatus(gift.id, now()) === 'ok');
    check();
    this.time.addEvent({ delay: 1000, loop: true, callback: check });
    this.listen('ShopPurchased', check);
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
    const { config, game, save } = this.ctx;
    if (config.finalImage && !this.textures.exists(FINAL_IMAGE)) {
      this.load.image(FINAL_IMAGE, `${import.meta.env.BASE_URL}${config.finalImage}`);
      this.load.start();
    }
    this.listen('LevelUp', ({ level }) =>
      this.celebrate(`Seviye ${level}!`, 'Enerjin doldu.', 'xp'),
    );
    const queueFinal = () => {
      if (config.features.finalScreen) this.queue.push(() => this.showFinal());
    };
    this.listen('FinalUnlocked', queueFinal);
    // Unlocked earlier but the page was closed before the player saw it.
    if (game.finalUnlocked && !save.settings.finalSeen) queueFinal();
    if (config.features.map) this.watchMap();
    this.listen('CellUnlocked', () => this.toast.show('Tahtada yeni bir hücre açıldı!'));
  }

  private watchMap(): void {
    const { game } = this.ctx;
    this.listen('LocationUnlocked', ({ locationId }) => {
      const name = game.map.location(locationId)?.name ?? locationId;
      this.celebrate('Yeni yer açıldı!', `${name} haritada seni bekliyor.`, 'key');
    });
    this.listen('LocationCompleted', ({ locationId }) => {
      const location = game.map.location(locationId);
      if (!location) return;
      const { coins, energy } = location.reward;
      this.celebrate(
        `${location.name} tamamlandı!`,
        `Ödülün: ${coins} coin ve ${energy} enerji.`,
        'gift',
      );
      if (game.map.allComplete())
        this.celebrate('Her yer hazır!', 'Haritadaki bütün yerleri tamamladın.', 'star');
    });
    const badges = () => {
      this.badgesDirty = true;
    };
    for (const name of [
      'StarsChanged',
      'CoinsChanged',
      'TaskCompleted',
      'LocationUnlocked',
    ] as const)
      this.listen(name, badges);
  }

  private celebrate(title: string, message: string, icon: string): void {
    const { ui, assets } = this.ctx;
    this.queue.push(() => celebrationPopup(this, ui, assets, { title, message, icon }));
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
      theme: this.ctx.theme.preference,
      setTheme: (preference) => this.setTheme(preference),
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

  private setTheme(preference: ThemePreference): void {
    // A visible change rebuilds the scenes; the popup comes back either way.
    this.ctx.reopenSettings = true;
    if (this.ctx.theme.set(preference)) return;
    this.ctx.reopenSettings = false;
    this.openSettings();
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
