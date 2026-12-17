import type Phaser from 'phaser';
import type { Animator } from './Animator';
import { BasicAnimator, type Durations } from './BasicAnimator';
import { NoopAnimator } from './NoopAnimator';

export interface AnimatorConfig {
  /** A 'juicy' animator joins in phase 3. */
  type: 'noop' | 'basic';
  durations: Durations;
}

/** Chosen from config.json -> animator. */
export function createAnimator(
  scene: Phaser.Scene,
  config: AnimatorConfig,
  unit: number,
  /** Colours of the merge sparks; the animator's own when left out. */
  sparks?: number[],
): Animator {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return config.type === 'basic'
    ? new BasicAnimator(scene, config.durations, reduced, unit, sparks)
    : new NoopAnimator();
}

export type { Animator, Point } from './Animator';
