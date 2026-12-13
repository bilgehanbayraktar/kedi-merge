/** Small pure helpers for HUD text. */

export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Progress inside the current level. `thresholds[i]` is the total XP needed to reach level i+2. */
export function xpProgress(
  xp: number,
  level: number,
  thresholds: readonly number[],
): { ratio: number; label: string } {
  const next = thresholds[level - 1];
  if (next === undefined) return { ratio: 1, label: 'MAKS' };
  const prev = level >= 2 ? (thresholds[level - 2] ?? 0) : 0;
  const done = Math.max(0, xp - prev);
  return { ratio: Math.min(1, done / (next - prev)), label: `${done}/${next - prev}` };
}
