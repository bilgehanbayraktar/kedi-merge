/** Board geometry derived from the configured size. Phaser-free so it can be unit tested. */
import { LAYOUT } from './theme';

export interface Board {
  cols: number;
  rows: number;
  /** Cell side in game pixels. */
  cell: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** While dragging, the item floats this far above the finger so it stays visible. */
  lift: number;
}

/** The largest square cells that fit between the order cards and the info bar, centred. */
export function computeBoard(cols: number, rows: number): Board {
  const { boardMargin, boardTop, boardBottom, gameWidth } = LAYOUT;
  const availableWidth = gameWidth - boardMargin * 2;
  const availableHeight = boardBottom - boardTop;
  const cell = Math.floor(Math.min(availableWidth / cols, availableHeight / rows));
  const width = cell * cols;
  const height = cell * rows;
  return {
    cols,
    rows,
    cell,
    width,
    height,
    x: Math.floor((gameWidth - width) / 2),
    y: boardTop + Math.floor((availableHeight - height) / 2),
    lift: Math.round(cell * 0.55),
  };
}

export function cellCenter(index: number, board: Board): { x: number; y: number } {
  const { cell, x, y, cols } = board;
  return {
    x: x + (index % cols) * cell + cell / 2,
    y: y + Math.floor(index / cols) * cell + cell / 2,
  };
}

/** Cell index under the point, or null when outside the board. */
export function cellAt(px: number, py: number, board: Board): number | null {
  const col = Math.floor((px - board.x) / board.cell);
  const row = Math.floor((py - board.y) / board.cell);
  if (col < 0 || col >= board.cols || row < 0 || row >= board.rows) return null;
  return row * board.cols + col;
}

/** Cell a dragged item lands on: judged where the item is drawn, not under the finger. */
export function dropCell(px: number, py: number, board: Board): number | null {
  if (py >= LAYOUT.infoY) return null; // finger on the info bar: cancel
  return cellAt(px, py - board.lift, board);
}
