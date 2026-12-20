import Phaser from 'phaser';
import { COLORS, FONT_DISPLAY, hex } from '../theme';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, 'Floppy penguin', { fontFamily: FONT_DISPLAY, fontSize: '56px', color: hex(COLORS.ink) })
      .setOrigin(0.5);
  }
}
