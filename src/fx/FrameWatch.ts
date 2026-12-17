/** Notices a sustained low frame rate. Phaser-free so it can be unit tested. */
const WINDOW_MS = 2000;
/** One slow window can be a hiccup (loading, a tab change); two in a row are not. */
const STRIKES = 2;
/** A longer gap means the page was hidden, not that it was slow. */
const GAP_MS = 500;

export class FrameWatch {
  private start: number | null = null;
  private last = 0;
  private frames = 0;
  private slow = 0;

  constructor(private minFps: number) {}

  /** Call once per frame. True when the last windows were all too slow; then it starts over. */
  frame(now: number): boolean {
    if (this.start === null || now - this.last > GAP_MS) {
      this.start = this.last = now;
      this.frames = this.slow = 0;
      return false;
    }
    this.last = now;
    this.frames++;
    const elapsed = now - this.start;
    if (elapsed < WINDOW_MS) return false;
    this.slow = (this.frames * 1000) / elapsed < this.minFps ? this.slow + 1 : 0;
    this.start = now;
    this.frames = 0;
    if (this.slow < STRIKES) return false;
    this.slow = 0;
    return true;
  }
}

/** How many flakes are left after a slow spell. */
export function fewerFlakes(count: number, min: number): number {
  return Math.max(Math.min(count, min), Math.round(count * 0.6));
}
