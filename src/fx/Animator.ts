import type { EntityView } from '../render/EntityView';

export interface Point {
  x: number;
  y: number;
}
type View = EntityView;

/**
 * Purely visual. Game state is already updated when these are called; the caller guarantees the
 * final visual state once the promise settles (positions, visibility, destroy), so an animator
 * may be interrupted (new input on the same view) without corrupting the view. Every promise
 * resolves, also when the animation is interrupted.
 */
export interface Animator {
  move(view: View, to: Point): Promise<void>;
  swap(a: View, aTo: Point, b: View, bTo: Point): Promise<void>;
  /** `source` and `target` slide into `result`'s cell; the caller destroys them afterwards. */
  merge(source: View, target: View, result: View): Promise<void>;
  /** `from` is the generator position (null when the item appears out of nowhere). */
  spawn(view: View, from: Point | null): Promise<void>;
  /** Item leaves the board for an order. Caller destroys the view afterwards. */
  deliver(view: View): Promise<void>;
  /** Item is sold. Caller destroys the view afterwards. */
  sell(view: View): Promise<void>;
  /** Drop was rejected: shake and return to `home`. */
  invalidDrop(view: View, home: Point): Promise<void>;
  levelUp(target: View): Promise<void>;

  /** The view starts following the finger. */
  pickUp(view: View): void;
  putDown(view: View): void;
  /** Tap feedback (generators). */
  press(view: View): void;
  /** Slow endless breathing while nothing happens. */
  idle(view: View): void;
  /** Marks a valid merge target during a drag. */
  hint(view: View, on: boolean): void;
  /** Stops everything attached to a view; call before it leaves the board. */
  release(view: View): void;
}
