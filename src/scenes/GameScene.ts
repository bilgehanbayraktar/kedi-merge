import Phaser from 'phaser';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }
  create(): void {
    this.add.text(360, 640, 'Kedi Merge', { fontSize: '48px', color: '#333' }).setOrigin(0.5);
    this.scene.launch('UI');
  }
}
