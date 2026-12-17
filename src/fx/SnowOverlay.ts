import Phaser from 'phaser';
import { fewerFlakes, FrameWatch } from './FrameWatch';

/** From config.json -> season.snow. Lengths are game pixels (a phone shows about half of them). */
export interface SnowConfig {
  count: number;
  /** A slow device gets fewer flakes, but not fewer than this. */
  minCount: number;
  minFps: number;
  /** Share of the flakes in the near layer: bigger, faster, more opaque. */
  nearShare: number;
  size: [number, number];
  alpha: [number, number];
  /** Fall per second. */
  speed: [number, number];
  /** Sideways swing to each side. */
  sway: [number, number];
}

const FLAKE = 'fx:flake';
const FLAKE_SIZE = 16;
const OFFSCREEN = 12;
/** Flakes never die; they start again at the top. */
const FOREVER = 1e12;
type Layer = 'far' | 'near';

/** Where in a [min, max] range a layer picks its values: the far half or the near half. */
function pick([min, max]: [number, number], layer: Layer): number {
  const t = (Math.random() + (layer === 'near' ? 1 : 0)) / 2;
  return min + (max - min) * t;
}

function flakeClass(config: SnowConfig, layer: Layer, width: number, height: number) {
  return class Flake extends Phaser.GameObjects.Particles.Particle {
    private lane = 0;
    private fall = 0;
    private swing = 0;
    private phase = 0;

    override fire(): boolean {
      super.fire();
      this.lane = Math.random() * width;
      this.y = Math.random() * height;
      this.fall = pick(config.speed, layer);
      this.swing = pick(config.sway, layer);
      this.phase = Math.random() * Math.PI * 2;
      this.scaleX = this.scaleY = pick(config.size, layer) / FLAKE_SIZE;
      this.alpha = pick(config.alpha, layer);
      this.x = this.lane;
      return true;
    }

    /** Phaser asks whether the particle died: only when the snow was thinned. */
    override update(delta: number): boolean {
      const step = Math.min(delta, 100) / 1000;
      this.y += this.fall * step;
      this.phase += step * 1.1;
      if (this.y > height + OFFSCREEN) {
        this.y = -OFFSCREEN;
        this.lane = Math.random() * width;
      }
      this.x = this.lane + Math.sin(this.phase) * this.swing;
      return this.lifeCurrent <= 0;
    }
  };
}

/** Falling snow over everything in its scene below `depth`. Takes no input. */
export class SnowOverlay {
  private layers: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; share: number }[];
  private watch: FrameWatch;
  private shown = 0;
  private readonly onVisibility = () => this.setPaused(document.hidden);

  constructor(
    scene: Phaser.Scene,
    private config: SnowConfig,
    tint: number,
    depth: number,
    density = 1,
  ) {
    if (!scene.textures.exists(FLAKE)) {
      const g = scene.make.graphics({}, false);
      const r = FLAKE_SIZE / 2;
      // A soft rim around a solid middle.
      g.fillStyle(0xffffff, 0.45).fillCircle(r, r, r);
      g.fillStyle(0xffffff, 1).fillCircle(r, r, r * 0.7);
      g.generateTexture(FLAKE, FLAKE_SIZE, FLAKE_SIZE);
      g.destroy();
      scene.textures.get(FLAKE).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    const { width, height } = scene.scale;
    const layer = (name: Layer, share: number) => ({
      share,
      emitter: scene.add
        .particles(0, 0, FLAKE, {
          emitting: false,
          lifespan: FOREVER,
          tint,
          particleClass: flakeClass(config, name, width, height),
        })
        .setDepth(depth),
    });
    this.layers = [layer('far', 1 - config.nearShare), layer('near', config.nearShare)];
    this.watch = new FrameWatch(config.minFps);
    this.setDensity(density);
    document.addEventListener('visibilitychange', this.onVisibility);
    scene.events.once('shutdown', () =>
      document.removeEventListener('visibilitychange', this.onVisibility),
    );
  }

  /** Flakes on screen. */
  get count(): number {
    return this.shown;
  }

  /** 1 = as configured. */
  setDensity(density: number): void {
    this.setCount(Math.round(this.config.count * density));
  }

  /** Call once per frame: thins the snow while the device cannot keep up. */
  update(now: number): void {
    if (this.watch.frame(now)) this.setCount(fewerFlakes(this.shown, this.config.minCount));
  }

  private setCount(count: number): void {
    if (count === this.shown) return;
    this.shown = count;
    for (const { emitter, share } of this.layers) {
      let extra = emitter.getAliveParticleCount() - Math.round(count * share);
      if (extra < 0) emitter.emitParticle(-extra);
      else
        emitter.forEachAlive((flake) => {
          if (extra-- > 0) flake.kill();
        }, this);
    }
  }

  private setPaused(paused: boolean): void {
    for (const { emitter } of this.layers)
      if (paused) emitter.pause();
      else emitter.resume();
  }
}
