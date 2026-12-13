/** Board geometry. Phaser-free so it can be unit tested. */
import { LAYOUT } from './theme';

export function cellCenter(index: number, cols: number): { x: number; y: number } {
  const { cell, boardX, boardY } = LAYOUT;
  return {
    x: boardX + (index % cols) * cell + cell / 2,
    y: boardY + Math.floor(index / cols) * cell + cell / 2,
  };
}

/** Cell index under the point, or null when outside the board. */
export function cellAt(x: number, y: number, cols: number, rows: number): number | null {
  const { cell, boardX, boardY } = LAYOUT;
  const col = Math.floor((x - boardX) / cell);
  const row = Math.floor((y - boardY) / cell);
  if (col < 0 || col >= cols || row < 0 || row >= rows) return null;
  return row * cols + col;
}
