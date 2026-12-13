import type { Animator } from './Animator';
import { NoopAnimator } from './NoopAnimator';

export type AnimatorName = 'noop' | 'basic';

/** Chosen from config.json -> animator. 'basic' arrives in Milestone 9; until then it falls back to Noop. */
export function createAnimator(name: AnimatorName): Animator {
  switch (name) {
    case 'noop':
    case 'basic':
      return new NoopAnimator();
  }
}

export type { Animator, Point } from './Animator';
