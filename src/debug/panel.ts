/**
 * Developer panel: a DOM overlay that drives the core directly. Opened by a floating button in dev
 * mode, or anywhere by tapping the settings title five times.
 */
import type { Game } from '../core/game';

export interface DebugDeps {
  game: Game;
  now: () => number;
  resetSave: () => void;
  showFinal: () => void;
  /** Automatic, on, off, and round again; rebuilds the scenes. */
  nextSeason: () => void;
  /** Steps through snow densities; says how much falls now. */
  nextSnow: () => string;
  onOpen: () => void;
  onClose: () => void;
}

interface Action {
  label: string;
  run: (deps: DebugDeps) => string;
  /** Close the panel before running (the result appears in the game). */
  closes?: boolean;
}

const advance = (minutes: number): Action => ({
  label: `Zaman +${minutes} dk`,
  run: ({ game, now }) => {
    // Ticking with a later clock grants the regen; the next real tick re-anchors the timestamp.
    game.tick(now() + minutes * 60_000);
    return `Enerji: ${game.getEnergy(now())}`;
  },
});

export const debugActions: Action[] = [
  {
    label: 'Enerji doldur',
    run: ({ game, now }) => {
      const missing = game.content.config.energy.max - game.getEnergy(now());
      if (missing > 0) game.addEnergy(missing, now());
      return 'Enerji dolu';
    },
  },
  {
    label: 'Coin +100',
    run: ({ game }) => {
      game.addCoins(100);
      return `Coin: ${game.coins}`;
    },
  },
  {
    label: 'Yıldız +5',
    run: ({ game }) => {
      game.addStars(5);
      return `Yıldız: ${game.stars}`;
    },
  },
  {
    label: 'Seviye ayarla',
    run: ({ game, now }) => {
      const max = game.content.config.xpThresholds.length + 1;
      const target = Math.floor(Number(window.prompt(`Hangi seviye? (${game.level}-${max})`)));
      const needed = game.content.config.xpThresholds[target - 2];
      if (!(target > game.level) || needed === undefined) return 'Yalnızca yukarı: değişmedi';
      game.addXp(needed - game.xp, now());
      return `Seviye: ${game.level}`;
    },
  },
  {
    label: 'Tüm lokasyonları aç',
    run: ({ game }) => {
      game.unlockAllLocations();
      return 'Hepsi açık';
    },
  },
  {
    label: "Şömine'yi ver",
    run: ({ game }) =>
      ({ ok: 'Şömine tahtada', owned: 'Zaten var', board_full: 'Tahta dolu' })[
        game.grantGenerator('somine')
      ],
  },
  {
    label: 'Sezon modu',
    closes: true,
    run: ({ nextSeason }) => {
      nextSeason();
      return '';
    },
  },
  { label: 'Kar yoğunluğu', run: ({ nextSnow }) => nextSnow() },
  {
    label: 'İstenen itemleri ekle',
    run: ({ game }) => {
      const order = game.orders.find((o) => game.matchOrder(o) === null);
      if (!order) return 'Tüm siparişler hazır';
      for (const r of order.requirements) {
        if (game.addItem(r.chainId, r.level) === null) return 'Tahta dolu';
      }
      return 'Eklendi';
    },
  },
  advance(10),
  advance(60),
  {
    label: 'Siparişleri yenile',
    run: ({ game }) => {
      game.refreshOrders();
      return 'Yenilendi';
    },
  },
  {
    label: 'Finali tetikle',
    closes: true,
    run: ({ game, showFinal }) => {
      if (game.finalUnlocked) showFinal();
      else game.forceFinal();
      return '';
    },
  },
  {
    label: 'Kaydı sıfırla',
    run: ({ resetSave }) => {
      if (!window.confirm('Kayıt silinsin mi?')) return '';
      resetSave();
      return 'Sıfırlanıyor...';
    },
  },
];

let openPanel: HTMLElement | null = null;

export function openDebugPanel(deps: DebugDeps): void {
  if (openPanel) return;
  const button = (label: string, run: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText =
      'display:block;width:100%;margin:6px 0;padding:10px;border:0;border-radius:8px;background:#e86a92;color:#fff;font:bold 15px system-ui,sans-serif;';
    b.addEventListener('click', run);
    return b;
  };
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;';
  const box = document.createElement('div');
  box.style.cssText =
    'width:260px;max-height:92%;overflow:auto;background:#fff;border-radius:14px;padding:12px;font:14px system-ui,sans-serif;color:#5a3a46;text-align:center;';
  const status = document.createElement('div');
  status.style.cssText = 'min-height:18px;';
  const close = () => {
    panel.remove();
    openPanel = null;
    deps.onClose();
  };
  box.append(Object.assign(document.createElement('strong'), { textContent: 'Geliştirici' }));
  for (const action of debugActions) {
    box.append(
      button(action.label, () => {
        if (action.closes) close();
        status.textContent = action.run(deps);
      }),
    );
  }
  box.append(status, button('Kapat', close));
  panel.append(box);
  document.body.append(panel);
  openPanel = panel;
  deps.onOpen();
}

/** Small floating opener, only used in dev builds. Returns its remover. */
export function addDebugButton(onClick: () => void): () => void {
  const b = document.createElement('button');
  b.textContent = '🐞';
  b.setAttribute('aria-label', 'Geliştirici paneli');
  b.style.cssText =
    'position:fixed;right:4px;top:50%;z-index:5;border:0;border-radius:50%;width:32px;height:32px;opacity:.5;';
  b.addEventListener('click', onClick);
  document.body.append(b);
  return () => b.remove();
}
