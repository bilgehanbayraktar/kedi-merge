import { describe, expect, it } from 'vitest';
import { cellAt, cellCenter, dropCell } from './boardLayout';
import { DRAG_LIFT, GAME_HEIGHT, GAME_WIDTH, LAYOUT } from './theme';

describe('board layout', () => {
  it('maps every cell centre back to its index', () => {
    for (let i = 0; i < 7 * 9; i++) {
      const { x, y } = cellCenter(i, 7);
      expect(cellAt(x, y, 7, 9)).toBe(i);
    }
  });

  it('returns null outside the board', () => {
    expect(cellAt(LAYOUT.boardX - 1, LAYOUT.boardY, 7, 9)).toBeNull();
    expect(cellAt(LAYOUT.boardX, LAYOUT.boardY - 1, 7, 9)).toBeNull();
    expect(cellAt(LAYOUT.boardX + 7 * LAYOUT.cell, LAYOUT.boardY, 7, 9)).toBeNull();
    expect(cellAt(LAYOUT.boardX, LAYOUT.boardY + 9 * LAYOUT.cell, 7, 9)).toBeNull();
  });

  it('drops where the lifted item is, reaching every cell without leaving the board area', () => {
    for (let i = 0; i < 7 * 9; i++) {
      const { x, y } = cellCenter(i, 7);
      expect(y + DRAG_LIFT).toBeLessThan(LAYOUT.infoY);
      expect(dropCell(x, y + DRAG_LIFT, 7, 9)).toBe(i);
    }
    expect(dropCell(360, LAYOUT.infoY + 10, 7, 9)).toBeNull();
  });

  it('keeps the board and the info bar on screen', () => {
    expect(LAYOUT.boardX + 7 * LAYOUT.cell).toBeLessThanOrEqual(GAME_WIDTH);
    expect(LAYOUT.boardY + 9 * LAYOUT.cell).toBeLessThanOrEqual(LAYOUT.infoY);
    expect(LAYOUT.infoY).toBeLessThan(GAME_HEIGHT);
  });
});
