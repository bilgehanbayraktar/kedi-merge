import Phaser from 'phaser';
import type { GameEventName, GameEvents } from '../core/events';
import { getContext, type AppContext } from './context';

/**
 * A scene that can be stopped and started again (the theme change does that): everything it
 * subscribes to outside itself is released when it shuts down.
 */
export class AppScene extends Phaser.Scene {
  protected ctx!: AppContext;
  private releases: (() => void)[] = [];

  init(): void {
    this.ctx = getContext(this);
    this.events.once('shutdown', () => {
      for (const release of this.releases.splice(0)) release();
    });
  }

  protected own(release: () => void): void {
    this.releases.push(release);
  }

  /** `bus.on` that lasts as long as the scene. */
  protected listen<K extends GameEventName>(
    name: K,
    handler: (payload: GameEvents[K]) => void,
  ): void {
    this.own(this.ctx.bus.on(name, handler));
  }

  /** A listener on this scene's own events (sleep, wake). */
  protected onScene(event: string, handler: () => void): void {
    this.events.on(event, handler);
    this.own(() => this.events.off(event, handler));
  }
}
