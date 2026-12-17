import { describe, expect, it } from 'vitest';
import { fewerFlakes, FrameWatch } from './FrameWatch';

/** Feeds `ms` of frames at a steady rate; counts how often the watch complained. */
function run(watch: FrameWatch, from: number, ms: number, fps: number): number {
  let complaints = 0;
  for (let t = from; t <= from + ms; t += 1000 / fps) if (watch.frame(t)) complaints++;
  return complaints;
}

describe('frame watch', () => {
  it('is quiet at full speed', () => {
    expect(run(new FrameWatch(45), 0, 20_000, 60)).toBe(0);
  });

  it('complains about a lasting slowdown, again and again', () => {
    const complaints = run(new FrameWatch(45), 0, 20_000, 25);
    expect(complaints).toBeGreaterThanOrEqual(4);
    expect(complaints).toBeLessThanOrEqual(5);
  });

  it('forgives one slow spell and time spent hidden', () => {
    const watch = new FrameWatch(45);
    expect(run(watch, 0, 2100, 25)).toBe(0);
    expect(run(watch, 2120, 6000, 60)).toBe(0);
    expect(run(watch, 60_000, 6000, 60)).toBe(0);
  });

  it('thins the snow step by step down to the minimum', () => {
    expect(fewerFlakes(55, 15)).toBe(33);
    expect(fewerFlakes(20, 15)).toBe(15);
    expect(fewerFlakes(15, 15)).toBe(15);
    expect(fewerFlakes(8, 15)).toBe(8);
  });
});
