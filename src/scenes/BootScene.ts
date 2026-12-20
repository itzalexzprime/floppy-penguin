import Phaser from 'phaser';
import { loadSave } from '../save';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    const hasName = loadSave(localStorage).username !== '';
    this.scene.start(hasName ? 'Menu' : 'Name');
  }
}
