import Phaser from 'phaser';
import type { EntityView } from '../render/EntityView';
import type { Animator, Point } from './Animator';

type View = EntityView;

/** Milliseconds; from config.json -> animator.durations. */
export interface Durations {
  move: number;
  mergeSlide: number;
  mergePop: number;
  spawn: number;
  deliver: number;
  sell: number;
  invalid: number;
  press: number;
  shake: number;
  breathe: number;
}

const SPARK = 'fx:spark';
const SPARK_TINTS = [0xffc233, 0xffffff, 0xe86a92];
const DRAG_SCALE = 1.15;
const SHAKE_INTENSITY = 0.003;
const REDUCED_FACTOR = 0.3;

type Tween = Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>;

/**
 * Tweens, squash/stretch, a small particle burst and a light camera shake. Container transforms
 * carry one-off animations; `view.art` carries the endless breathing, so they never fight.
 */
export class BasicAnimator implements Animator {
  /** Cancel functions of the running one-off tweens per view. */
  private running = new Map<View, Set<() => void>>();
  /** Bumped on every interruption so multi-step sequences know to stop. */
  private generation = new WeakMap<View, number>();
  private loops = new Map<View, Phaser.Tweens.Tween>();
  private decorations = new Map<View, Map<'shadow' | 'glow', Phaser.GameObjects.Shape>>();
  private d: Durations;

  constructor(
    private scene: Phaser.Scene,
    durations: Durations,
    private reducedMotion: boolean,
    /** Cell size relative to the 96 px design size. */
    private unit: number = 1,
    private sparks: number[] = SPARK_TINTS,
  ) {
    const factor = reducedMotion ? REDUCED_FACTOR : 1;
    this.d = Object.fromEntries(
      Object.entries(durations).map(([k, v]) => [k, Math.max(1, v * factor)]),
    ) as unknown as Durations;
    if (!scene.textures.exists(SPARK)) {
      const g = scene.make.graphics({}, false);
      g.fillStyle(0xffffff, 1).fillCircle(7, 7, 7);
      g.generateTexture(SPARK, 14, 14);
      g.destroy();
    }
  }

  async move(view: View, to: Point): Promise<void> {
    this.cancel(view);
    await this.run(view, { x: to.x, y: to.y, duration: this.d.move, ease: 'Cubic.easeOut' });
  }

  async swap(a: View, aTo: Point, b: View, bTo: Point): Promise<void> {
    await Promise.all([this.move(a, aTo), this.move(b, bTo)]);
  }

  async merge(source: View, target: View, result: View): Promise<void> {
    this.release(source);
    this.release(target);
    const to = { x: result.x, y: result.y };
    const generation = this.generationOf(result);
    const slide = { x: to.x, y: to.y, duration: this.d.mergeSlide, ease: 'Cubic.easeOut' };
    await Promise.all([this.run(source, slide), this.run(target, slide)]);
    source.setVisible(false);
    target.setVisible(false);
    // Picked up or removed while the two were still sliding.
    if (!result.active || this.generationOf(result) !== generation) return;

    this.burst(to);
    result.setVisible(true).setScale(0.4);
    const step = (scaleX: number, scaleY: number, share: number) =>
      this.run(result, { scaleX, scaleY, duration: this.d.mergePop * share, ease: 'Quad.easeOut' });
    // squash, stretch, settle
    if (!(await step(1.25, 0.8, 0.45))) return;
    if (!(await step(0.9, 1.12, 0.3))) return;
    await step(1, 1, 0.25);
  }

  async spawn(view: View, from: Point | null): Promise<void> {
    this.cancel(view);
    const to = { x: view.x, y: view.y };
    if (from) view.setPosition(from.x, from.y);
    view.setScale(0.3);
    await this.run(view, {
      x: to.x,
      y: to.y,
      scale: 1,
      duration: this.d.spawn,
      ease: 'Back.easeOut',
    });
  }

  async deliver(view: View): Promise<void> {
    this.release(view);
    await this.run(view, {
      y: view.y - 140,
      scale: 1.3,
      alpha: 0,
      duration: this.d.deliver,
      ease: 'Cubic.easeOut',
    });
  }

  async sell(view: View): Promise<void> {
    this.release(view);
    await this.run(view, {
      y: view.y + 40,
      scale: 0.1,
      alpha: 0,
      duration: this.d.sell,
      ease: 'Back.easeIn',
    });
  }

  async invalidDrop(view: View, home: Point): Promise<void> {
    this.cancel(view);
    if (!this.reducedMotion) {
      const wobble = await this.run(view, {
        angle: { from: -12, to: 12 },
        duration: this.d.invalid / 4,
        yoyo: true,
        repeat: 1,
      });
      if (!wobble) return;
      view.setAngle(0);
    }
    await this.run(view, { x: home.x, y: home.y, duration: this.d.move, ease: 'Cubic.easeOut' });
  }

  async levelUp(target: View): Promise<void> {
    this.cancel(target);
    await this.run(target, { scale: 1.25, duration: this.d.mergePop / 2, yoyo: true });
  }

  pickUp(view: View): void {
    this.cancel(view);
    const shadow = this.scene.add.ellipse(
      0,
      46 * this.unit,
      58 * this.unit,
      14 * this.unit,
      0x3b2630,
      0.2,
    );
    this.decorate(view, 'shadow', shadow);
    void this.run(view, { scale: DRAG_SCALE, duration: this.d.press, ease: 'Quad.easeOut' });
  }

  putDown(view: View): void {
    this.undecorate(view, 'shadow');
    this.cancel(view);
  }

  press(view: View): void {
    this.cancel(view);
    void this.run(view, {
      scaleX: 0.88,
      scaleY: 0.82,
      duration: this.d.press,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  idle(view: View): void {
    this.loop(view, 1.05, this.d.breathe);
  }

  hint(view: View, on: boolean): void {
    this.stopLoop(view);
    this.undecorate(view, 'glow');
    if (!on) return;
    const glow = this.scene.add.circle(0, 0, 44 * this.unit, 0xffd34d, 0.5);
    this.decorate(view, 'glow', glow);
    this.loop(view, 1.14, this.d.breathe / 3);
  }

  release(view: View): void {
    this.cancel(view);
    this.stopLoop(view);
    this.undecorate(view, 'shadow');
    this.undecorate(view, 'glow');
  }

  // ---------- internals ----------
  private generationOf(view: View): number {
    return this.generation.get(view) ?? 0;
  }

  /** Stops the one-off tweens and restores the resting transform. */
  private cancel(view: View): void {
    this.generation.set(view, this.generationOf(view) + 1);
    const set = this.running.get(view);
    this.running.delete(view);
    for (const stop of set ?? []) stop();
    if (view.active) view.setScale(1).setAngle(0).setAlpha(1).setVisible(true);
  }

  /** Resolves true when the tween completed, false when it was cancelled. */
  private run(view: View, config: Tween): Promise<boolean> {
    return new Promise((resolve) => {
      let set = this.running.get(view);
      if (!set) this.running.set(view, (set = new Set()));
      const finish = (completed: boolean) => {
        set.delete(stop);
        resolve(completed);
      };
      const tween = this.scene.tweens.add({
        ...config,
        targets: view,
        onComplete: () => finish(true),
      });
      const stop = () => {
        tween.remove();
        finish(false);
      };
      set.add(stop);
    });
  }

  private loop(view: View, scale: number, duration: number): void {
    if (this.reducedMotion) return;
    this.stopLoop(view);
    this.loops.set(
      view,
      this.scene.tweens.add({
        targets: view.art,
        scale,
        duration,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
  }

  private stopLoop(view: View): void {
    this.loops.get(view)?.remove();
    this.loops.delete(view);
    if (view.active) view.art.setScale(1);
  }

  private decorate(view: View, kind: 'shadow' | 'glow', shape: Phaser.GameObjects.Shape): void {
    this.undecorate(view, kind);
    view.addAt(shape, 0);
    let map = this.decorations.get(view);
    if (!map) this.decorations.set(view, (map = new Map()));
    map.set(kind, shape);
  }

  private undecorate(view: View, kind: 'shadow' | 'glow'): void {
    this.decorations.get(view)?.get(kind)?.destroy();
    this.decorations.get(view)?.delete(kind);
  }

  private burst(at: Point): void {
    if (this.reducedMotion) return;
    const emitter = this.scene.add
      .particles(at.x, at.y, SPARK, {
        speed: { min: 90, max: 240 },
        lifespan: 420,
        scale: { start: 1, end: 0 },
        tint: this.sparks,
        emitting: false,
      })
      .setDepth(9);
    emitter.explode(14);
    this.scene.time.delayedCall(600, () => emitter.destroy());
    this.scene.cameras.main.shake(this.d.shake, SHAKE_INTENSITY);
  }
}
