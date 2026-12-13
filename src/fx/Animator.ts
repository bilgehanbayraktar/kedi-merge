import type Phaser from 'phaser';

export interface Point {
  x: number;
  y: number;
}
type View = Phaser.GameObjects.Container;

/**
 * Purely visual. Game state is already updated when these are called; the caller guarantees the
 * final visual state once the promise settles (positions, scale, alpha, destroy), so an animator
 * may be interrupted or skipped (e.g. tweens killed by new input) without corrupting the view.
 */
export interface Animator {
  move(view: View, to: Point): Promise<void>;
  swap(a: View, aTo: Point, b: View, bTo: Point): Promise<void>;
  /** `source` is dragged onto `target`; both get destroyed by the caller afterwards. `result` is created hidden at the target cell. */
  merge(source: View, target: View, result: View): Promise<void>;
  /** `from` is the generator position (null when the item appears out of nowhere). View is already at its final cell. */
  spawn(view: View, from: Point | null): Promise<void>;
  /** Item leaves the board for an order. Caller destroys the view afterwards. */
  deliver(view: View): Promise<void>;
  /** Item is sold. Caller destroys the view afterwards. */
  sell(view: View): Promise<void>;
  /** Drop was rejected: return to `home`. */
  invalidDrop(view: View, home: Point): Promise<void>;
  levelUp(target: View): Promise<void>;
}
