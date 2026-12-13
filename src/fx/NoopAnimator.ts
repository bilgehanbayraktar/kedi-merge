import type { EntityView } from '../render/EntityView';
import type { Animator, Point } from './Animator';

type View = EntityView;
const done = () => Promise.resolve();

/** No animation: everything snaps. The safe fallback and the choice for tests. */
export class NoopAnimator implements Animator {
  move(view: View, to: Point): Promise<void> {
    view.setPosition(to.x, to.y);
    return done();
  }
  swap(a: View, aTo: Point, b: View, bTo: Point): Promise<void> {
    a.setPosition(aTo.x, aTo.y);
    b.setPosition(bTo.x, bTo.y);
    return done();
  }
  merge(_source: View, _target: View, result: View): Promise<void> {
    result.setVisible(true);
    return done();
  }
  invalidDrop(view: View, home: Point): Promise<void> {
    view.setPosition(home.x, home.y);
    return done();
  }
  spawn = done;
  deliver = done;
  sell = done;
  levelUp = done;
  pickUp(): void {}
  putDown(): void {}
  press(): void {}
  idle(): void {}
  hint(): void {}
  release(): void {}
}
