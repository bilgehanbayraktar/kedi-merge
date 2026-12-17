/** Small pure helpers for interface text. */

/** Upper case the Turkish way: "Şanti" becomes "ŞANTİ", not "ŞANTI". */
export function upper(text: string): string {
  return text.toLocaleUpperCase('tr-TR');
}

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

/** "19 sa 5 dk", "5 dk" or "<1 dk". */
export function formatWait(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 1) return '<1 dk';
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} sa ${minutes % 60} dk` : `${minutes} dk`;
}
