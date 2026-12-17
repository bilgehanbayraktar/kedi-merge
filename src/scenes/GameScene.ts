import Phaser from 'phaser';
import { createAnimator, type Animator } from '../fx';
import type { Cell } from '../core/types';
import { cellAt, cellCenter, computeBoard, dropCell, type Board } from '../render/boardLayout';
import type { EntityView } from '../render/EntityView';
import { ItemRenderer } from '../render/ItemRenderer';
import { burst } from '../render/burst';
import { COLORS, ENTITY_SIZE, hexToInt, seasonLook } from '../render/theme';
import { drawGarland, drawSnowdrifts, iceTexture } from '../render/winterBoard';
import { confirmPopup } from '../render/ui/Popup';
import { makeText } from '../render/ui/text';
import { cellId } from '../core/game';
import { AppScene } from './AppScene';

/** Pointer travel (game px) after which a press becomes a drag instead of a tap. */
const DRAG_THRESHOLD = 12;
const DEPTH = { tiles: 0, needed: 0.5, selection: 1, garland: 1.5, entity: 2, dragged: 10 };

interface Press {
  pointerId: number;
  entityId: number;
  startX: number;
  startY: number;
  dragging: boolean;
}

/** The board: renders core state, turns drags and taps into core calls. */
export class GameScene extends AppScene {
  private itemRenderer!: ItemRenderer;
  private views = new Map<number, EntityView>();
  private highlight!: Phaser.GameObjects.Graphics;
  private needed!: Phaser.GameObjects.Graphics;
  private neededDirty = true;
  private dimDirty = true;
  private animator!: Animator;
  private board!: Board;
  private hinted: EntityView[] = [];
  private press: Press | null = null;
  /** Cover drawn over each still locked cell, by cell index. */
  private locks = new Map<number, Phaser.GameObjects.Container>();
  private lockPress: { pointerId: number; index: number } | null = null;

  constructor() {
    super('Game');
  }

  create(): void {
    this.board = computeBoard(this.ctx.game.cols, this.ctx.game.rows);
    this.animator = createAnimator(
      this,
      this.ctx.config.animator,
      this.board.cell / ENTITY_SIZE,
      seasonLook()?.sparks,
    );
    this.itemRenderer = new ItemRenderer(
      this,
      this.ctx.game.content,
      this.ctx.assets,
      this.board.cell,
    );
    // The instance is reused when the scene restarts.
    this.views.clear();
    this.hinted = [];
    this.press = null;
    this.lockPress = null;
    this.neededDirty = true;
    this.dimDirty = true;
    this.drawBoard();
    this.locks.clear();
    this.drawLocks();
    this.highlight = this.add.graphics().setDepth(DEPTH.selection);
    this.needed = this.add.graphics().setDepth(DEPTH.needed);
    this.ctx.game.cells.forEach((cell) => this.addView(cell));
    this.subscribe();

    // Otherwise releasing a drag over a HUD button never reaches this scene.
    this.input.setGlobalTopOnly(false);
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.own(this.ctx.selection.onChange(() => this.drawHighlight()));
    this.listen('EnergyChanged', () => {
      this.dimDirty = true;
    });
    this.listen('LevelUp', () => {
      for (const view of this.views.values())
        if (view.kind === 'generator')
          void this.animator.levelUp(view).then(() => this.animator.idle(view));
    });

    this.onScene('sleep', () => this.cancelDrag());
    this.scene.launch('UI');
    this.scene.launch('Shell');
  }

  override update(): void {
    if (this.dimDirty) {
      this.dimDirty = false;
      this.dimGenerators();
    }
    // Redrawn once per frame: events fire while the core is still mid-operation.
    if (!this.neededDirty) return;
    this.neededDirty = false;
    this.drawNeeded();
  }

  /** Soft green tile behind items that an open order asks for. */
  private drawNeeded(): void {
    this.needed.clear();
    const size = this.board.cell - 8;
    for (const id of this.ctx.game.neededItemIds()) {
      const index = this.indexOf(id);
      if (index === null) continue;
      const { x, y } = cellCenter(index, this.board);
      this.needed.fillStyle(COLORS.ready, 0.3);
      this.needed.fillRoundedRect(x - size / 2, y - size / 2, size, size, 14);
    }
  }

  // ---------- Input ----------
  private onDown(p: Phaser.Input.Pointer): void {
    if (this.press || this.ctx.ui.blocked) return;
    const { cells } = this.ctx.game;
    const index = cellAt(p.x, p.y, this.board);
    if (index === null) return;
    const cell = cells[index];
    if (this.ctx.game.lockAt(index)) {
      this.ctx.selection.set(null);
      this.lockPress = { pointerId: p.id, index };
      return;
    }
    if (!cell || cell.kind === 'empty') {
      this.ctx.selection.set(null);
      return;
    }
    this.press = { pointerId: p.id, entityId: cell.id, startX: p.x, startY: p.y, dragging: false };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const press = this.press;
    if (!press || p.id !== press.pointerId) return;
    const view = this.views.get(press.entityId);
    if (!view) return;
    if (!press.dragging) {
      if (Math.hypot(p.x - press.startX, p.y - press.startY) < DRAG_THRESHOLD) return;
      press.dragging = true;
      view.setDepth(DEPTH.dragged);
      this.animator.pickUp(view);
      this.showHints(press.entityId);
      this.ctx.selection.set(press.entityId);
    }
    view.setPosition(p.x, p.y - this.board.lift);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const lock = this.lockPress;
    if (lock && p.id === lock.pointerId) {
      this.lockPress = null;
      if (cellAt(p.x, p.y, this.board) === lock.index && !this.ctx.ui.blocked)
        void this.offerUnlock(lock.index);
      return;
    }
    const press = this.press;
    if (!press || p.id !== press.pointerId) return;
    this.press = null;
    const view = this.views.get(press.entityId);
    const from = this.indexOf(press.entityId);
    if (!view || from === null) return;
    if (!press.dragging) {
      this.ctx.selection.set(press.entityId);
      if (view.kind === 'generator') {
        this.animator.press(view);
        this.ctx.game.tapGenerator(from, this.ctx.now());
      }
      return;
    }
    this.clearHints();
    this.animator.putDown(view);
    view.setDepth(DEPTH.entity);
    if (view.kind === 'generator') this.animator.idle(view);
    const to = p.wasCanceled ? null : dropCell(p.x, p.y, this.board);
    const result = to === null ? 'noop' : this.ctx.game.moveItem(from, to);
    if (result !== 'noop') return;
    const home = cellCenter(from, this.board);
    if (to === from) void this.animator.move(view, home);
    else void this.animator.invalidDrop(view, home);
  }

  private drawLocks(): void {
    const size = this.board.cell - 4;
    const season = seasonLook();
    const ice = season && iceTexture(this, size, season);
    const color = hexToInt(COLORS.lockText);
    for (let i = 0; i < this.board.cols * this.board.rows; i++) {
      const lock = this.ctx.game.lockAt(i);
      if (!lock) continue;
      const { x, y } = cellCenter(i, this.board);
      const g = this.add.graphics();
      if (!ice)
        g.fillStyle(COLORS.lockCover, 0.8).fillRoundedRect(-size / 2, -size / 2, size, size, 16);
      // Padlock
      g.lineStyle(6, color, 1).beginPath();
      g.arc(0, -18, 11, Math.PI, 0).strokePath();
      g.lineBetween(-11, -18, -11, -8).lineBetween(11, -18, 11, -8);
      g.fillStyle(color, 1).fillRoundedRect(-18, -12, 36, 26, 6);
      const level = makeText(this, 0, size / 2 - 20, `Sv ${lock.unlockLevel}`, {
        fontSize: '22px',
        fontStyle: 'bold',
        color: COLORS.lockText,
      }).setOrigin(0.5);
      const cover = this.add.container(x, y, [g, level]).setDepth(DEPTH.tiles);
      if (ice) cover.addAt(this.add.image(0, 0, ice), 0);
      this.locks.set(i, cover);
    }
  }

  private async offerUnlock(index: number): Promise<void> {
    const { game, ui, toast } = this.ctx;
    const lock = game.lockAt(index);
    if (!lock) return;
    if (game.coins < lock.coinCost) {
      toast(`Seviye ${lock.unlockLevel}'de açılır ya da ${lock.coinCost} coin`);
      return;
    }
    const ok = await confirmPopup(this.scene.get('Shell'), ui, {
      title: 'Hücre açılsın mı?',
      message: `${lock.coinCost} coin ile hemen aç. Seviye ${lock.unlockLevel} olunca kendiliğinden de açılır.`,
      yes: 'Aç',
    });
    if (ok) game.unlockCell(cellId(...lock.cell));
  }

  /** The cover of a newly opened cell grows and fades away. */
  private openCell(id: string): void {
    for (const [index, cover] of this.locks) {
      if (cellId(index % this.board.cols, Math.floor(index / this.board.cols)) !== id) continue;
      this.locks.delete(index);
      burst(this, cover.x, cover.y, this.ctx.config.animator.durations.unlock * 1.5, 80, 3);
      this.tweens.add({
        targets: cover,
        alpha: 0,
        scale: 1.35,
        duration: this.ctx.config.animator.durations.unlock,
        ease: 'Cubic.easeOut',
        onComplete: () => cover.destroy(),
      });
    }
  }

  /** Leaving the tab mid-drag puts the item back. */
  private cancelDrag(): void {
    const press = this.press;
    this.press = null;
    if (!press?.dragging) return;
    this.clearHints();
    const view = this.views.get(press.entityId);
    const from = this.indexOf(press.entityId);
    if (!view || from === null) return;
    this.animator.putDown(view);
    view.setDepth(DEPTH.entity);
    if (view.kind === 'generator') this.animator.idle(view);
    const home = cellCenter(from, this.board);
    view.setPosition(home.x, home.y);
  }

  /** Lights up every item the dragged one could merge with. */
  private showHints(draggedId: number): void {
    const { game } = this.ctx;
    const dragged = game.findItem(draggedId)?.item;
    if (!dragged || dragged.level >= game.chainMaxLevel(dragged.chainId)) return;
    for (const c of game.cells) {
      if (c.kind !== 'item' || c.id === draggedId) continue;
      if (c.chainId !== dragged.chainId || c.level !== dragged.level) continue;
      const view = this.views.get(c.id);
      if (!view) continue;
      this.animator.hint(view, true);
      this.hinted.push(view);
    }
  }

  private clearHints(): void {
    for (const view of this.hinted) if (view.active) this.animator.hint(view, false);
    this.hinted = [];
  }

  /** Generators look sleepy while there is not enough energy to use them. */
  private dimGenerators(): void {
    const { game, now } = this.ctx;
    const energy = game.getEnergy(now());
    for (const c of game.cells) {
      if (c.kind !== 'generator') continue;
      const cost = game.content.generators.find((g) => g.id === c.generatorId)?.energyCost ?? 0;
      this.views.get(c.id)?.art.setAlpha(energy < cost ? 0.45 : 1);
    }
  }

  // ---------- Core events -> views ----------
  private subscribe(): void {
    const { selection } = this.ctx;
    const dirty = () => {
      this.neededDirty = true;
    };
    for (const name of [
      'ItemMoved',
      'ItemsSwapped',
      'ItemsMerged',
      'ItemSpawned',
      'ItemRemoved',
      'OrderCreated',
      'OrderCompleted',
    ] as const)
      this.listen(name, dirty);
    this.listen('CellUnlocked', ({ cellId: id }) => this.openCell(id));
    this.listen('GeneratorPlaced', ({ cell }) => {
      this.addView(cell);
      this.dimDirty = true;
    });
    this.listen('ItemMoved', ({ cell, to }) => {
      if (cell.kind === 'empty') return;
      const view = this.views.get(cell.id);
      if (view) void this.animator.move(view, cellCenter(to, this.board));
      this.drawHighlight();
    });
    this.listen('ItemsSwapped', ({ a, b, cellA, cellB }) => {
      if (cellA.kind === 'empty' || cellB.kind === 'empty') return;
      const va = this.views.get(cellA.id);
      const vb = this.views.get(cellB.id);
      if (va && vb)
        void this.animator.swap(va, cellCenter(a, this.board), vb, cellCenter(b, this.board));
      this.drawHighlight();
    });
    this.listen('ItemsMerged', ({ removed, result }) => {
      const source = this.takeView(removed[0].id);
      const target = this.takeView(removed[1].id);
      const view = this.addView(result)?.setVisible(false);
      if (source && target && view) {
        void this.animator.merge(source, target, view).then(() => {
          source.destroy();
          target.destroy();
          if (view.active) view.setVisible(true);
        });
      }
      selection.set(result.id);
    });
    this.listen('ItemSpawned', ({ item, from }) => {
      const view = this.addView(item);
      if (view) void this.animator.spawn(view, from === null ? null : cellCenter(from, this.board));
    });
    this.listen('ItemRemoved', ({ item, reason }) => {
      const view = this.takeView(item.id);
      if (view) {
        const done = reason === 'sold' ? this.animator.sell(view) : this.animator.deliver(view);
        void done.then(() => view.destroy());
      }
      if (selection.id === item.id) selection.set(null);
    });
  }

  // ---------- Views ----------
  private addView(cell: Cell): EntityView | null {
    if (cell.kind === 'empty') return null;
    const index = this.indexOf(cell.id);
    if (index === null) return null;
    const view = this.itemRenderer.create(cell);
    const { x, y } = cellCenter(index, this.board);
    view.setPosition(x, y).setDepth(DEPTH.entity);
    if (cell.kind === 'generator') this.animator.idle(view);
    this.views.set(cell.id, view);
    return view;
  }

  private takeView(id: number): EntityView | undefined {
    const view = this.views.get(id);
    this.views.delete(id);
    return view;
  }

  private indexOf(entityId: number): number | null {
    const i = this.ctx.game.cells.findIndex((c) => c.kind !== 'empty' && c.id === entityId);
    return i < 0 ? null : i;
  }

  private drawBoard(): void {
    const { cols, rows, cell, x, y, width, height } = this.board;
    const g = this.add.graphics().setDepth(DEPTH.tiles);
    g.fillStyle(COLORS.boardBg, 1);
    g.fillRoundedRect(x - 6, y - 6, width + 12, height + 12, 22);
    for (let i = 0; i < cols * rows; i++) {
      const centre = cellCenter(i, this.board);
      const even = ((i % cols) + Math.floor(i / cols)) % 2 === 0;
      g.fillStyle(even ? COLORS.tileA : COLORS.tileB, 1);
      g.fillRoundedRect(centre.x - cell / 2 + 2, centre.y - cell / 2 + 2, cell - 4, cell - 4, 16);
    }
    const season = seasonLook();
    if (!season) return;
    drawSnowdrifts(this, this.board, season).setDepth(DEPTH.tiles);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    drawGarland(this, this.board, season, still).setDepth(DEPTH.garland);
  }

  private drawHighlight(): void {
    this.highlight.clear();
    const id = this.ctx.selection.id;
    const index = id === null ? null : this.indexOf(id);
    if (index === null) return;
    const { x, y } = cellCenter(index, this.board);
    const size = this.board.cell - 4;
    this.highlight.lineStyle(5, COLORS.select, 1);
    this.highlight.strokeRoundedRect(x - size / 2, y - size / 2, size, size, 16);
  }
}
