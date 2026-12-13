import Phaser from 'phaser';
import { GAME_WIDTH, LAYOUT } from '../render/theme';
import { Button } from '../render/ui/Button';
import { Panel } from '../render/ui/Panel';
import { confirmPopup } from '../render/ui/Popup';
import { makeText } from '../render/ui/text';
import { getContext, type AppContext } from './context';

const BAR_HEIGHT = 72;
const MARGIN = 12;

/** HUD drawn above the board. Milestone 4: info bar with the sell button. */
export class UIScene extends Phaser.Scene {
  private ctx!: AppContext;
  private info!: Phaser.GameObjects.Text;
  private sellButton!: Button;

  constructor() {
    super('UI');
  }

  create(): void {
    this.ctx = getContext(this);
    const top = LAYOUT.infoY;
    const middle = top + BAR_HEIGHT / 2;
    new Panel(this, MARGIN, top, GAME_WIDTH - MARGIN * 2, BAR_HEIGHT);
    this.info = makeText(this, MARGIN + 24, middle, '', {
      fontSize: '28px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    this.sellButton = new Button(this, GAME_WIDTH - MARGIN - 100, middle, 176, 58, 'Sat', () => {
      void this.confirmSell();
    });
    this.ctx.selection.onChange(() => this.refresh());
    this.refresh();
  }

  private refresh(): void {
    const { game, selection, config } = this.ctx;
    const cell = game.cells.find((c) => c.kind !== 'empty' && c.id === selection.id);
    this.sellButton.setVisible(cell?.kind === 'item');
    if (cell?.kind === 'item') {
      this.info.setText(`${this.itemName(cell.chainId, cell.level)} · Seviye ${cell.level}`);
      this.sellButton.setLabel(`Sat (+${game.sellValue(cell.level)})`);
    } else if (cell?.kind === 'generator') {
      const def = game.content.generators.find((g) => g.id === cell.generatorId);
      this.info.setText(`${def?.name ?? '?'} · Üretici`);
    } else {
      this.info.setText(config.hintText);
    }
  }

  private async confirmSell(): Promise<void> {
    const { game, selection, ui } = this.ctx;
    const found = selection.id === null ? null : game.findItem(selection.id);
    if (!found || ui.blocked) return;
    const { item } = found;
    const ok = await confirmPopup(this, ui, {
      title: 'Satılsın mı?',
      message: `${this.itemName(item.chainId, item.level)} ${game.sellValue(item.level)} coin karşılığında satılacak.`,
      yes: 'Sat',
    });
    if (ok) game.sellItem(item.id);
  }

  private itemName(chainId: string, level: number): string {
    return this.ctx.game.content.chains.find((c) => c.id === chainId)?.levels[level - 1] ?? '?';
  }
}
