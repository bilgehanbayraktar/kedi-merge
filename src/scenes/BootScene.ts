import Phaser from 'phaser';
import { AssetLoader } from '../assets/AssetLoader';
import { hideSplash } from '../platform/splash';
import { getContext } from './context';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    void AssetLoader.load(this).then((assets) => {
      const ctx = getContext(this);
      assets.setTheme(ctx.season.active);
      ctx.assets = assets;
      this.scene.start('Game');
      hideSplash();
    });
  }
}
