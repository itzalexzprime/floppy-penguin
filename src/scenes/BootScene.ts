import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { loadSave } from '../save';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    const hasName = loadSave(appStorage).username !== '';
    this.scene.start(hasName ? 'Menu' : 'Name');
  }
}
