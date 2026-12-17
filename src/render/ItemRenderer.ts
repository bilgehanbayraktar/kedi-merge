import Phaser from 'phaser';
import { assetKeys, type AssetRegistry } from '../assets/registry';
import type { GameContent, GeneratorCell, ItemCell } from '../core/types';
import { EntityView } from './EntityView';
import { upper } from './format';
import { COLORS, darken, ENTITY_SIZE, hexToInt, shade } from './theme';
import { makeIcon } from './ui/icon';
import { makeText } from './ui/text';

/**
 * Creates the visual for an item or generator. Uses a registered sprite when present, otherwise a
 * placeholder. Both occupy the same ENTITY_SIZE box so adding sprites never shifts the layout.
 */
export class ItemRenderer {
  constructor(
    private scene: Phaser.Scene,
    private content: GameContent,
    private assets: AssetRegistry,
    /** Board cell side; art is scaled from its design size to fill it. */
    private cellSize: number = ENTITY_SIZE,
  ) {}

  private get unit(): number {
    return this.cellSize / ENTITY_SIZE;
  }

  create(cell: ItemCell | GeneratorCell): EntityView {
    return cell.kind === 'item' ? this.createItem(cell) : this.createGenerator(cell);
  }

  private createItem(cell: ItemCell): EntityView {
    const view = new EntityView(this.scene, cell.id, 'item', this.cellSize);
    view.art.add(this.itemArt(cell.chainId, cell.level).setScale(this.unit));
    return view;
  }

  /** The picture of an item (sprite or placeholder), ENTITY_SIZE wide, centred on its origin. */
  itemArt(chainId: string, level: number): Phaser.GameObjects.Container {
    const art = this.scene.add.container(0, 0);
    const key = this.assets.texture(assetKeys.item(chainId, level));
    if (key) {
      art.add(this.scene.add.image(0, 0, key).setDisplaySize(ENTITY_SIZE, ENTITY_SIZE));
      return art;
    }
    const chain = this.content.chains.find((c) => c.id === chainId);
    const max = chain?.levels.length ?? 1;
    const t = max > 1 ? (level - 1) / (max - 1) : 0;
    const base = shade(hexToInt(chain?.color ?? '#999999'));
    const fill = darken(base, 1 - 0.5 * t);
    const border = darken(base, 0.55 - 0.2 * t);
    const g = this.scene.add.graphics();
    const size = ENTITY_SIZE - 12;
    g.fillStyle(fill, 1).fillRoundedRect(-size / 2, -size / 2, size, size, 16);
    g.lineStyle(2 + level * 1.2, border, 1).strokeRoundedRect(-size / 2, -size / 2, size, size, 16);
    const num = makeText(this.scene, 0, -14, String(level), {
      fontSize: '44px',
      fontStyle: 'bold',
      color: COLORS.textLight,
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5);
    const name = makeText(this.scene, 0, 38, chain?.levels[level - 1] ?? '?', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: COLORS.textLight,
      stroke: '#000000',
      strokeThickness: 3,
      align: 'center',
      wordWrap: { width: size - 6 },
    }).setOrigin(0.5, 1);
    art.add([g, num, name]);
    return art;
  }

  private createGenerator(cell: GeneratorCell): EntityView {
    const view = new EntityView(this.scene, cell.id, 'generator', this.cellSize);
    view.art.add(this.generatorArt(cell.generatorId).setScale(this.unit));
    // Energy badge: marks generators as "tap me, costs energy".
    const badge = this.scene.add.container(32 * this.unit, -32 * this.unit);
    badge.add([
      this.scene.add.circle(0, 0, 16, COLORS.panel).setStrokeStyle(2, COLORS.panelStroke),
      makeIcon(this.scene, this.assets, 'energy', 0, 0, 28),
    ]);
    view.add(badge);
    return view;
  }

  /** The picture of a generator, under the same rules as `itemArt`. */
  generatorArt(generatorId: string): Phaser.GameObjects.Container {
    const art = this.scene.add.container(0, 0);
    const key = this.assets.texture(assetKeys.generator(generatorId));
    if (key) {
      art.add(this.scene.add.image(0, 0, key).setDisplaySize(ENTITY_SIZE, ENTITY_SIZE));
      return art;
    }
    const def = this.content.generators.find((g) => g.id === generatorId);
    const chain = this.content.chains.find((c) => c.id === def?.chainId);
    const color = shade(hexToInt(chain?.color ?? '#999999'));
    const g = this.scene.add.graphics();
    g.fillStyle(darken(color, 0.7), 1).fillCircle(0, 0, 44);
    g.fillStyle(color, 1).fillCircle(0, 0, 38);
    g.lineStyle(5, COLORS.paper, 1).strokeCircle(0, 0, 41);
    const letter = makeText(this.scene, 0, 2, upper((def?.name ?? '?').charAt(0)), {
      fontSize: '46px',
      fontStyle: 'bold',
      color: COLORS.textLight,
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5);
    art.add([g, letter]);
    return art;
  }
}
