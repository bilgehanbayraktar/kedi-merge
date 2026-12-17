import { addDebugButton, openDebugPanel } from '../debug/panel';
import { copyText, openTextDialog } from '../platform/textDialog';
import { SnowOverlay } from '../fx/SnowOverlay';
import type { SeasonPreference } from '../platform/season';
import type { ThemePreference } from '../platform/theme';
import { ItemRenderer } from '../render/ItemRenderer';
import type { Tab } from '../render/nav';
import { shopNews } from '../render/shopNews';
import { seasonLook } from '../render/theme';
import { finalPopup } from '../render/ui/dialogs';
import { Hud } from '../render/ui/Hud';
import { makeIcon } from '../render/ui/icon';
import { celebrationPopup, confirmPopup, type CelebrationOptions } from '../render/ui/Popup';
import { settingsPopup } from '../render/ui/settings';
import { TabBar } from '../render/ui/TabBar';
import { Toast } from '../render/ui/Toast';
import { AppScene } from './AppScene';

const FINAL_IMAGE = 'final:image';
/** Over the bars, the board and the map; popups start at 1000. */
const SNOW_DEPTH = 900;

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
  private snow: SnowOverlay | null = null;
  /** Changed by the developer panel only. */
  private snowDensity = 1;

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
    this.watchShop();
    this.letItSnow();
    if (import.meta.env.DEV) this.own(addDebugButton(() => this.openDebug()));
    // Restarted (theme change): show the same tab and settings again.
    if (this.ctx.nav.tab !== 'play') this.show(this.ctx.nav.tab);
    if (this.ctx.reopenSettings) {
      this.ctx.reopenSettings = false;
      this.openSettings();
    }
  }

  override update(time: number): void {
    this.snow?.update(time);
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

  /** Not for players who asked for less motion. */
  private letItSnow(): void {
    this.snow = null;
    const look = seasonLook();
    if (!look || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { snow } = this.ctx.config.season;
    this.snow = new SnowOverlay(this, snow, look.flake, SNOW_DEPTH, this.snowDensity);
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
    if (config.features.map)
      this.listen('StarsChanged', ({ delta }) => {
        if (delta > 0) this.flyStars(delta);
      });
    this.listen('EnergyChanged', refresh);
    this.listen('XpGained', refresh);
    this.listen('LevelUp', refresh);
    this.listen('SpawnFailed', ({ reason }) => {
      this.toast.show(reason === 'no_energy' ? 'Enerjin bitti!' : 'Tahta dolu!');
    });
    // Keeps the countdown moving between regen events.
    this.time.addEvent({ delay: 1000, loop: true, callback: refresh });
  }

  /** A dot on the shop tab while there is something to collect or to discover. */
  private watchShop(): void {
    const { game, now, save } = this.ctx;
    const check = () =>
      this.tabBar.setBadge('shop', shopNews(game, now(), save.settings.seenProducts).size > 0);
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
    this.listen('ChainMaxReached', ({ chainId }) => this.celebrateChain(chainId));
  }

  /** The first item of a chain's last level, for chains that have a message for it. */
  private celebrateChain(chainId: string): void {
    const { game, assets, config } = this.ctx;
    const chain = game.content.chains.find((c) => c.id === chainId);
    const message = chain?.maxMessage;
    if (!chain || !message) return;
    const level = chain.levels.length;
    // Item art is drawn at 96 px; this brings it to the sprite's own 128.
    const picture = () =>
      new ItemRenderer(this, game.content, assets).itemArt(chainId, level).setScale(4 / 3);
    // Once the merge has been seen on the board.
    const { mergeSlide, mergePop } = config.animator.durations;
    this.time.delayedCall(mergeSlide + mergePop, () =>
      this.celebrate(`${chain.levels[level - 1]}!`, message, picture),
    );
  }

  private watchMap(): void {
    const { game } = this.ctx;
    this.listen('LocationUnlocked', ({ locationId }) => {
      const name = game.map.location(locationId)?.name ?? locationId;
      this.celebrate('Yeni yer açıldı!', `${name} haritada seni bekliyor.`, 'key', () =>
        this.ctx.freshUnlocks.add(locationId),
      );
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

  private celebrate(
    title: string,
    message: string,
    icon: CelebrationOptions['icon'],
    onClose?: () => void,
  ): void {
    const { ui, assets } = this.ctx;
    this.queue.push(() => celebrationPopup(this, ui, assets, { title, message, icon, onClose }));
  }

  /** Earned stars travel from where the player tapped to the counter. */
  private flyStars(count: number): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { assets, config } = this.ctx;
    const pointer = this.input.activePointer;
    const from =
      pointer.x || pointer.y
        ? { x: pointer.x, y: pointer.y }
        : { x: this.scale.width / 2, y: this.scale.height / 2 };
    for (let i = 0; i < Math.min(count, 5); i++) {
      const star = makeIcon(this, assets, 'star', from.x, from.y, 56).setDepth(1200);
      this.tweens.add({
        targets: star,
        x: this.hud.starTarget.x,
        y: this.hud.starTarget.y,
        scale: 0.6,
        delay: i * 90,
        duration: config.animator.durations.starFly,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          star.destroy();
          this.hud.bumpStars();
        },
      });
    }
  }

  private showFinal(): void {
    const { ui, config } = this.ctx;
    const image = this.textures.exists(FINAL_IMAGE) ? FINAL_IMAGE : null;
    finalPopup(this, ui, config.finalMessage, image, () => {
      this.ctx.save.updateSettings({ finalSeen: true });
    });
  }

  private openDebug(): void {
    // Checked here too, so the panel and its code are left out of production builds.
    if (!import.meta.env.DEV) return;
    const { game, ui, save, now } = this.ctx;
    openDebugPanel({
      game,
      now,
      resetSave: () => {
        save.reset();
        window.location.reload();
      },
      showFinal: () => this.showFinal(),
      nextSeason: () => {
        const order: SeasonPreference[] = ['auto', 'on', 'off'];
        const { season } = this.ctx;
        season.set(order[(order.indexOf(season.preference) + 1) % order.length]!);
        this.ctx.toast(`Sezon: ${season.preference} (${season.active ?? 'kapalı'})`);
      },
      nextSnow: () => {
        const order = [1, 2, 0, 0.5];
        this.snowDensity = order[(order.indexOf(this.snowDensity) + 1) % order.length]!;
        this.snow?.setDensity(this.snowDensity);
        return this.snow ? `Kar: ${this.snow.count} tane` : 'Kar kapalı (sezon ya da hareket)';
      },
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
      season: this.ctx.season.preference,
      setSeason: (preference) => this.setSeason(preference),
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
      openDebug: import.meta.env.DEV ? () => this.openDebug() : null,
      showFinal: game.finalUnlocked && config.features.finalScreen ? () => this.showFinal() : null,
    });
  }

  private setTheme(preference: ThemePreference): void {
    this.changeLook(() => this.ctx.theme.set(preference));
  }

  private setSeason(preference: SeasonPreference): void {
    this.changeLook(() => this.ctx.season.set(preference));
  }

  /** A visible change rebuilds the scenes; the settings popup comes back either way. */
  private changeLook(change: () => boolean): void {
    this.ctx.reopenSettings = true;
    if (change()) return;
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
