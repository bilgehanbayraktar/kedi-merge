import { describe, expect, it } from 'vitest';
import { cellAt, cellCenter, computeBoard, dropCell } from './boardLayout';
import { gameHeightFor, LAYOUT, setGameHeight } from './theme';

const SIZES = [
  [6, 7],
  [5, 6],
  [7, 9],
] as const;

describe('board layout', () => {
  it('fills the width or the height, whichever binds', () => {
    expect(computeBoard(6, 7).cell).toBe(105);
    expect(computeBoard(5, 6).cell).toBe(122);
    expect(computeBoard(7, 9).cell).toBe(81);
  });

  it('gives a tall phone the full-size cells back', () => {
    const height = gameHeightFor(390, 763); // installed iPhone, safe areas removed
    expect(height).toBe(1409);
    setGameHeight(height);
    expect(computeBoard(6, 7).cell).toBe(116);
    expect(LAYOUT.tabY + 96).toBe(height);
    setGameHeight(1280);
  });

  it('clamps the canvas height', () => {
    expect(gameHeightFor(1440, 900)).toBe(1280);
    expect(gameHeightFor(320, 900)).toBe(1560);
    expect(gameHeightFor(0, 0)).toBe(1280);
  });

  it.each(SIZES)('%ix%i stays inside its area', (cols, rows) => {
    const b = computeBoard(cols, rows);
    expect(b.x).toBeGreaterThanOrEqual(LAYOUT.boardMargin);
    expect(b.x + b.width).toBeLessThanOrEqual(LAYOUT.gameWidth - LAYOUT.boardMargin);
    expect(b.y).toBeGreaterThanOrEqual(LAYOUT.boardTop);
    expect(b.y + b.height).toBeLessThanOrEqual(LAYOUT.boardBottom);
  });

  it.each(SIZES)('%ix%i maps every cell centre back to its index', (cols, rows) => {
    const b = computeBoard(cols, rows);
    for (let i = 0; i < cols * rows; i++) {
      const { x, y } = cellCenter(i, b);
      expect(cellAt(x, y, b)).toBe(i);
    }
    expect(cellAt(b.x - 1, b.y, b)).toBeNull();
    expect(cellAt(b.x, b.y - 1, b)).toBeNull();
    expect(cellAt(b.x + b.width, b.y, b)).toBeNull();
    expect(cellAt(b.x, b.y + b.height, b)).toBeNull();
  });

  it.each(SIZES)('%ix%i: the lifted item can reach every cell', (cols, rows) => {
    const b = computeBoard(cols, rows);
    for (let i = 0; i < cols * rows; i++) {
      const { x, y } = cellCenter(i, b);
      expect(y + b.lift).toBeLessThan(LAYOUT.infoY);
      expect(dropCell(x, y + b.lift, b)).toBe(i);
    }
    expect(dropCell(360, LAYOUT.infoY + 10, b)).toBeNull();
  });
});
