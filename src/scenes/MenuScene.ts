import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { COLORS, FONT_BODY_STACK, hex } from '../theme';
import { loadSave } from '../save';
import { addBody, addButton, addMenuBackdrop, addTitle, onResizeRestart } from '../ui/widgets';
import { drawPenguin } from '../art/penguin-art';
import { formatTime } from './WinScene';
import { unlockAudio } from '../audio/hub';

export class MenuScene extends Phaser.Scene {
  private notice = '';

  constructor() {
    super('Menu');
  }

  init(data: { notice?: string }): void {
    this.notice = data?.notice ?? '';
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const wide = width > height * 1.1;
    addMenuBackdrop(this);
    const save = loadSave(appStorage);

    const heroX = wide ? width * 0.28 : cx;
    const heroY = wide ? height * 0.42 : height * 0.2;
    const heroScale = wide ? Math.min(4.2, width / 330) : Math.min(3.2, width / 140);
    const peng = this.add.graphics().setPosition(heroX, heroY);
    drawPenguin(peng, { skin: save.equipped.skin, hat: save.equipped.hat }, { squashX: heroScale, squashY: heroScale, facing: 1, charge: 0 });
    this.tweens.add({ targets: peng, y: heroY - 12, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const colX = wide ? width * 0.68 : cx;
    const titleY = wide ? height * 0.17 : height * 0.36;
    addTitle(this, colX, titleY, 'Floppy penguin', Math.min(64, width / 9));
    addBody(this, colX, titleY + 44, `Hello, ${save.username}`, 20);

    const bw = Math.min(320, width - 48);
    const bh = Math.min(62, height * 0.09);
    const gap = bh + 14;
    let y = titleY + 110;
    const items: [string, () => void, 'primary' | 'secondary' | 'quiet'][] = [
      ['Climb Normal', () => this.play('normal'), 'primary'],
      ['Climb Hardcore', () => this.play('hardcore'), 'secondary'],
      ['Co-op', () => this.scene.start('Lobby'), 'secondary'],
      ['Wardrobe', () => this.scene.start('Wardrobe'), 'quiet'],
      ['Settings', () => this.scene.start('Settings'), 'quiet'],
    ];
    for (const [label, fn, variant] of items) {
      addButton(this, colX, y, bw, bh, label, fn, variant);
      y += gap;
    }
    const b = save.best;
    const bestLine = [b.normal ? `Normal ${formatTime(b.normal)}` : null, b.hardcore ? `Hardcore ${formatTime(b.hardcore)}` : null].filter(Boolean).join('   ');
    if (bestLine) this.add.text(colX, y + 6, `Best: ${bestLine}`, { fontFamily: FONT_BODY_STACK, fontSize: '18px', color: hex(COLORS.ink) }).setOrigin(0.5);

    if (this.notice) {
      this.add.text(cx, 28, this.notice, { fontFamily: FONT_BODY_STACK, fontSize: '20px', color: hex(COLORS.ink), backgroundColor: '#FFE8A3', padding: { x: 16, y: 8 } }).setOrigin(0.5, 0);
    }
    onResizeRestart(this, { notice: this.notice });
  }

  private play(mode: 'normal' | 'hardcore'): void {
    unlockAudio();
    this.scene.start('Game', { mode });
  }
}
