import type { Cell, GameContent, GameState } from '../../core/types';

export interface BoardSize {
  cols: number;
  rows: number;
}

/**
 * Moves a saved board onto the configured size. Positions are kept where they still exist (anchored
 * to the bottom, where the generators live). If the new board cannot hold everything, the lowest
 * level items are sold, so nothing is lost without payment.
 */
export function fitBoard(state: GameState, from: BoardSize, content: GameContent): GameState {
  const to = content.config.board;
  if (from.cols === to.cols && from.rows === to.rows) return state;

  const entities = state.cells
    .map((cell, i) => ({ cell, col: i % from.cols, row: Math.floor(i / from.cols) }))
    .filter((e) => e.cell.kind !== 'empty');
  const rank = (c: Cell) => (c.kind === 'item' ? c.level : Infinity);
  entities.sort((a, b) => rank(b.cell) - rank(a.cell));
  const capacity = to.cols * to.rows;
  const kept = entities.slice(0, capacity);

  const prices = content.config.sellValues;
  let coins = state.coins;
  for (const { cell } of entities.slice(capacity)) {
    if (cell.kind === 'item') coins += prices[Math.min(cell.level, prices.length) - 1] ?? 0;
  }

  const cells: Cell[] = Array.from({ length: capacity }, () => ({ kind: 'empty' as const }));
  const homeless: Cell[] = [];
  for (const { cell, col, row } of kept) {
    const newRow = row - (from.rows - to.rows);
    if (col < to.cols && newRow >= 0 && newRow < to.rows) cells[newRow * to.cols + col] = cell;
    else homeless.push(cell);
  }
  for (const cell of homeless) cells[cells.findIndex((c) => c.kind === 'empty')] = cell;
  return { ...state, cells, coins };
}
