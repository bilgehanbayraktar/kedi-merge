import Phaser from 'phaser';
import { ENTITY_SIZE } from './theme';

/** Visual for one item or generator. Keyed by the core entity id. */
export class EntityView extends Phaser.GameObjects.Container {
  /** The picture itself. Scaled and dimmed independently of the container's own animations. */
  readonly art: Phaser.GameObjects.Container;

  constructor(
    scene: Phaser.Scene,
    readonly entityId: number,
    readonly kind: 'item' | 'generator',
  ) {
    super(scene, 0, 0);
    this.art = scene.add.container(0, 0);
    this.add(this.art);
    this.setSize(ENTITY_SIZE, ENTITY_SIZE);
    scene.add.existing(this);
  }
}
