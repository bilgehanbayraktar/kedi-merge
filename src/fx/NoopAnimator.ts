import type { Animator, Point } from './Animator';
import type Phaser from 'phaser';

type View = Phaser.GameObjects.Container;

/** No animation: everything snaps. Also the safe fallback and the choice for tests/reduced motion. */
export class NoopAnimator implements Animator {
  move(view: View, to: Point): Promise<void> {
    view.setPosition(to.x, to.y);
    return Promise.resolve();
  }
  swap(a: View, aTo: Point, b: View, bTo: Point): Promise<void> {
    a.setPosition(aTo.x, aTo.y);
    b.setPosition(bTo.x, bTo.y);
    return Promise.resolve();
  }
  merge(_source: View, _target: View, result: View): Promise<void> {
    result.setVisible(true);
    return Promise.resolve();
  }
  spawn(): Promise<void> {
    return Promise.resolve();
  }
  deliver(): Promise<void> {
    return Promise.resolve();
  }
  sell(): Promise<void> {
    return Promise.resolve();
  }
  invalidDrop(view: View, home: Point): Promise<void> {
    view.setPosition(home.x, home.y);
    return Promise.resolve();
  }
  levelUp(): Promise<void> {
    return Promise.resolve();
  }
}
