import Phaser from 'phaser';
import type { LocationDef, Point, TaskDef } from '../core/types';
import { createPositionEditor, positionsJson, type PositionEditor } from '../debug/positions';
import { copyText, openTextDialog } from '../platform/textDialog';
import { contains, isBetweenBars, mapScrollRange, NODE_SIZE } from '../render/map/layout';
import { breakLock } from '../render/map/lockBreak';
import { drawLocation } from '../render/map/locationView';
import { drawMap, type Target } from '../render/map/mapView';
import { taskPopup } from '../render/map/taskPopup';
import { AppScene } from './AppScene';

/** Pointer travel (game px) after which a press scrolls instead of tapping. */
const DRAG_THRESHOLD = 14;

/** The map tab: the overview, or one location's room. */
export class MapScene extends AppScene {
  /** Location being looked at; null shows the map. */
  private location: string | null = null;
  private targets: Target[] = [];
  private scroll: number | null = null;
  private freshTask: string | null = null;
  private editor: PositionEditor | null = null;
  private dirty = true;
  private press: {
    id: number;
    x: number;
    y: number;
    scroll: number;
    moved: boolean;
    drag?: { point: Point; x: number; y: number };
  } | null = null;

  constructor() {
    super('Map');
  }

  create(): void {
    const { ui } = this.ctx;
    // Opens at the bottom, where the first location is; a restart keeps the place.
    this.scroll ??= mapScrollRange(this.scale.height).max;
    this.dirty = true;
    this.press = null;

    const redraw = () => {
      this.dirty = true;
    };
    for (const name of [
      'StarsChanged',
      'CoinsChanged',
      'TaskCompleted',
      'LocationUnlocked',
    ] as const)
      this.listen(name, redraw);
    this.onScene('wake', redraw);
    this.onScene('sleep', () => {
      this.press = null;
    });
    this.own(
      ui.onChange(() => {
        this.input.enabled = !ui.blocked;
      }),
    );
    if (import.meta.env.DEV) this.addEditor();
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
  }

  override update(): void {
    // Core events fire mid-operation; redraw once per frame instead.
    if (this.dirty) {
      this.dirty = false;
      this.render();
    }
    this.playUnlocks();
  }

  /** Once the news has been read and the map is on screen. */
  private playUnlocks(): void {
    const { freshUnlocks, ui, game, config } = this.ctx;
    if (this.location !== null || ui.blocked || freshUnlocks.size === 0) return;
    for (const id of freshUnlocks) {
      const node = game.map.location(id)?.node;
      if (node) breakLock(this, node.x, node.y - NODE_SIZE / 2, config.animator.durations.unlock);
    }
    freshUnlocks.clear();
  }

  /** Dev only: drag nodes and slots into place and copy their coordinates. */
  private addEditor(): void {
    if (!import.meta.env.DEV) return;
    const { game, ui } = this.ctx;
    const editor = createPositionEditor(
      () => {
        this.dirty = true;
      },
      () => {
        ui.openModal();
        openTextDialog({
          title: 'Konumlar',
          value: positionsJson(game.content.map),
          readOnly: true,
          action: 'Kopyala',
          onAction: async (text) =>
            (await copyText(text)) ? 'Kopyalandı!' : 'Kopyalanamadı, metni elle seç.',
          onClose: () => ui.closeModal(),
        });
      },
    );
    this.editor = editor;
    this.onScene('sleep', () => editor.setVisible(false));
    this.onScene('wake', () => editor.setVisible(true));
    this.own(() => editor.remove());
  }

  private render(): void {
    const { game, assets, config } = this.ctx;
    this.tweens.killAll();
    this.children.removeAll(true);
    const location = this.location === null ? undefined : game.map.location(this.location);
    if (!location) {
      this.cameras.main.scrollY = this.scroll ?? 0;
      this.targets = drawMap(this, game, assets, {
        open: (id) => this.show(id),
        locked: (l) => this.sayLocked(l),
      });
      return;
    }
    this.cameras.main.scrollY = 0;
    this.targets = drawLocation(
      this,
      game,
      assets,
      location,
      this.freshTask,
      config.animator.durations.decorPop,
      { back: () => this.show(null), choose: (task) => this.choose(task) },
    );
    this.freshTask = null;
  }

  private show(location: string | null): void {
    this.location = location;
    this.dirty = true;
  }

  private sayLocked(location: LocationDef): void {
    this.ctx.toast(`${location.name}: Seviye ${location.unlockLevel} olunca açılır`);
  }

  private choose(task: TaskDef): void {
    const { game, assets, ui, now, toast } = this.ctx;
    taskPopup(
      this.scene.get('Shell'),
      ui,
      assets,
      game,
      task,
      () => {
        this.freshTask = task.id;
        game.completeTask(task.id, now());
      },
      toast,
    );
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.press || this.ctx.ui.blocked || !isBetweenBars(p.y)) return;
    this.press = { id: p.id, x: p.x, y: p.y, scroll: this.scroll ?? 0, moved: false };
    const point = this.editor?.active ? this.targetAt(p)?.point : undefined;
    if (point) this.press.drag = { point, x: point.x, y: point.y };
  }

  /** Last drawn is on top. */
  private targetAt(p: Phaser.Input.Pointer): Target | undefined {
    const y = p.y + this.cameras.main.scrollY;
    return [...this.targets].reverse().find((t) => contains(t.rect, p.x, y));
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const press = this.press;
    if (!press || p.id !== press.id) return;
    if (Math.hypot(p.x - press.x, p.y - press.y) > DRAG_THRESHOLD) press.moved = true;
    if (press.drag) {
      press.drag.point.x = Math.round(press.drag.x + p.x - press.x);
      press.drag.point.y = Math.round(press.drag.y + p.y - press.y);
      this.dirty = true;
      return;
    }
    if (!press.moved || this.location !== null) return;
    const { min, max } = mapScrollRange(this.scale.height);
    this.scroll = Phaser.Math.Clamp(press.scroll - (p.y - press.y), min, max);
    this.cameras.main.scrollY = this.scroll;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const press = this.press;
    if (!press || p.id !== press.id) return;
    this.press = null;
    if (press.moved || p.wasCanceled || this.ctx.ui.blocked) return;
    // A press that did not move is a tap, also while editing (that is how rooms are entered).
    const target = this.targetAt(p);
    target?.run();
  }
}
