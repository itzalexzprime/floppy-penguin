import Phaser from 'phaser';
import { COLORS } from '../theme';
import { addButton, addTitle } from '../ui/widgets';
import type { Mode } from '../save/types';

export type PauseData = { mode: Mode; coop?: boolean; leave?: () => void };

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(data: PauseData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.add.rectangle(cx, cy, width, height, COLORS.ink, 0.45).setInteractive();
    const w = Math.min(420, width - 40);
    const panelH = data.coop ? 280 : 340;
    const g = this.add.graphics();
    g.fillStyle(COLORS.snow, 1).fillRoundedRect(cx - w / 2, cy - panelH / 2, w, panelH, 28);
    g.lineStyle(4, COLORS.ink, 1).strokeRoundedRect(cx - w / 2, cy - panelH / 2, w, panelH, 28);
    const bw = Math.min(300, w - 40);
    if (data.coop) {
      addTitle(this, cx, cy - 84, 'Menu', 44);
      addButton(this, cx, cy, bw, 60, 'Back to climb', () => this.resume(false), 'primary');
      addButton(this, cx, cy + 80, bw, 56, 'Leave room', () => {
        this.scene.stop();
        data.leave?.();
      }, 'quiet');
      this.input.keyboard?.once('keydown-ESC', () => this.resume(false));
      return;
    }
    addTitle(this, cx, cy - 120, 'Paused', 44);
    addButton(this, cx, cy - 30, bw, 60, 'Resume', () => this.resume(true), 'primary');
    addButton(this, cx, cy + 50, bw, 56, 'Restart climb', () => {
      this.scene.stop();
      this.scene.start('Game', { mode: data.mode });
    }, 'secondary');
    addButton(this, cx, cy + 126, bw, 56, 'Back to menu', () => {
      this.scene.stop('Game');
      this.scene.start('Menu');
    }, 'quiet');
    this.input.keyboard?.once('keydown-ESC', () => this.resume(true));
  }

  private resume(wasPaused: boolean): void {
    this.scene.stop();
    if (wasPaused) this.scene.resume('Game');
  }
}
