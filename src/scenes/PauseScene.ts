import Phaser from 'phaser';
import { COLORS } from '../theme';
import { addButton, addTitle } from '../ui/widgets';
import type { Mode } from '../save/types';

export type PauseData = { mode: Mode };

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(data: PauseData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.add.rectangle(cx, cy, width, height, COLORS.ink, 0.45);
    const w = Math.min(420, width - 40);
    const g = this.add.graphics();
    g.fillStyle(COLORS.snow, 1).fillRoundedRect(cx - w / 2, cy - 170, w, 340, 28);
    g.lineStyle(4, COLORS.ink, 1).strokeRoundedRect(cx - w / 2, cy - 170, w, 340, 28);
    addTitle(this, cx, cy - 120, 'Paused', 44);
    addButton(this, cx, cy - 30, Math.min(300, w - 40), 60, 'Resume', () => this.resume(), 'primary');
    addButton(this, cx, cy + 50, Math.min(300, w - 40), 56, 'Restart climb', () => {
      this.scene.stop();
      this.scene.start('Game', { mode: data.mode });
    }, 'secondary');
    addButton(this, cx, cy + 126, Math.min(300, w - 40), 56, 'Back to menu', () => {
      this.scene.stop('Game');
      this.scene.start('Menu');
    }, 'quiet');
    this.input.keyboard?.once('keydown-ESC', () => this.resume());
  }

  private resume(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
