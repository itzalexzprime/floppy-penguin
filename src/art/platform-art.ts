import type Phaser from 'phaser';
import { COLORS } from '../theme';
import type { Platform } from '../game/level/types';

const LINE = 2.5;

/** Draws a platform centered on (0,0) so the caller can place and rotate the graphics object. */
export function drawPlatform(g: Phaser.GameObjects.Graphics, p: Pick<Platform, 'w' | 'h' | 'kind'>): void {
  const { w, h, kind } = p;
  const x = -w / 2;
  const y = -h / 2;
  const r = Math.min(14, h / 2);
  g.clear();

  const body = kind === 'ice' || kind === 'slope' ? 0xbfe3fa : kind === 'crumble' ? COLORS.butter : 0xe9f1fb;
  g.fillStyle(body, 1);
  g.fillRoundedRect(x, y, w, h, r);

  if (kind === 'snow' || kind === 'ground') {
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(x, y, w, Math.min(14, h * 0.55), { tl: r, tr: r, bl: 4, br: 4 });
    g.fillStyle(0xffffff, 1);
    for (let i = 0; i < Math.floor(w / 70); i++) g.fillCircle(x + 30 + i * 70, y + 14, 8);
  } else if (kind === 'ice' || kind === 'slope') {
    g.lineStyle(3, 0xffffff, 0.9);
    for (let i = 0; i < Math.floor(w / 60); i++) {
      g.lineBetween(x + 24 + i * 60, y + 7, x + 40 + i * 60, y + 7);
    }
  } else if (kind === 'crumble') {
    g.lineStyle(2, COLORS.ink, 0.7);
    g.lineBetween(x + w * 0.3, y, x + w * 0.36, y + h * 0.5);
    g.lineBetween(x + w * 0.36, y + h * 0.5, x + w * 0.31, y + h);
    g.lineBetween(x + w * 0.7, y, x + w * 0.64, y + h * 0.6);
  }
  g.lineStyle(LINE, COLORS.ink, 1);
  g.strokeRoundedRect(x, y, w, h, r);
}
