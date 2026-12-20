import Phaser from 'phaser';
import { COLORS, FONT_BODY_STACK, FONT_DISPLAY_STACK, hex } from '../theme';
import type { Mode } from '../save/types';

export type WinData = { mode: Mode; timeMs: number; unlocked: string[]; coop?: boolean };

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export class WinScene extends Phaser.Scene {
  constructor() {
    super('Win');
  }

  create(data: WinData): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.add.rectangle(cx, cy, width, height, COLORS.ink, 0.45);
    const panelW = Math.min(520, width - 40);
    const panel = this.add.graphics();
    panel.fillStyle(COLORS.snow, 1).fillRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 28);
    panel.lineStyle(4, COLORS.ink, 1).strokeRoundedRect(cx - panelW / 2, cy - 190, panelW, 380, 28);

    this.add.text(cx, cy - 140, 'Summit reached', { fontFamily: FONT_DISPLAY_STACK, fontSize: '44px', color: hex(COLORS.ink) }).setOrigin(0.5);
    this.add.text(cx, cy - 80, `${data.mode === 'hardcore' ? 'Hardcore' : 'Normal'} ${data.coop ? 'team climb' : 'climb'} in ${formatTime(data.timeMs)}`, {
      fontFamily: FONT_BODY_STACK, fontSize: '24px', color: hex(COLORS.ink),
    }).setOrigin(0.5);
    const unlockText = data.unlocked.length > 0 ? `New: ${data.unlocked.join(', ')}` : 'Nothing new to unlock this time';
    this.add.text(cx, cy - 25, unlockText, {
      fontFamily: FONT_BODY_STACK, fontSize: '20px', color: hex(COLORS.ink), align: 'center', wordWrap: { width: panelW - 60 },
    }).setOrigin(0.5);

    if (!data.coop) {
      this.button(cx, cy + 70, 'Climb again', () => {
        this.scene.stop();
        this.scene.start('Game', { mode: data.mode });
      }, true);
    }
    this.button(cx, cy + (data.coop ? 90 : 140), 'Back to menu', () => {
      this.scene.stop('Game');
      this.scene.start('Menu');
    }, data.coop === true);
  }

  private button(x: number, y: number, label: string, onClick: () => void, primary: boolean): void {
    const w = 260;
    const h = 52;
    const g = this.add.graphics();
    g.fillStyle(primary ? COLORS.pink : COLORS.ice, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 16);
    g.lineStyle(3, COLORS.ink, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 16);
    this.add.text(x, y, label, { fontFamily: FONT_DISPLAY_STACK, fontSize: '26px', color: hex(COLORS.ink) }).setOrigin(0.5);
    const hit = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', onClick);
  }
}
