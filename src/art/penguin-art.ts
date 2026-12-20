import type Phaser from 'phaser';
import { COLORS } from '../theme';
import type { HatId, SkinId } from '../save/types';

export type PenguinLook = { skin: SkinId; hat: HatId | null };
export type PenguinPose = { squashX: number; squashY: number; facing: 1 | -1; charge: number };

const SKIN_COLORS: Record<SkinId, { body: number; belly: number }> = {
  classic: { body: COLORS.penguin, belly: 0xffffff },
  mint: { body: 0x8fd6bd, belly: 0xf4fff9 },
  lilac: { body: 0xb9a6ea, belly: 0xfff6ff },
  golden: { body: COLORS.penguin, belly: 0xffdf80 },
};
const BEAK = 0xffc27a;
const BLUSH = 0xffb5c8;
const LINE = 2.5;

/** Draws a belly-lying penguin facing right, centered on (0,0), about 64 x 38 px. */
export function drawPenguin(g: Phaser.GameObjects.Graphics, look: PenguinLook, pose: PenguinPose): void {
  const c = SKIN_COLORS[look.skin];
  g.clear();
  const s = 0.5;
  const f = pose.facing;
  const X = (x: number) => (x - 65) * s * f * pose.squashX;
  const Y = (y: number) => (y - 40) * s * pose.squashY;
  const W = (w: number) => w * s * pose.squashX;
  const H = (h: number) => h * s * pose.squashY;
  const ink = COLORS.ink;

  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: number, outline = true) => {
    g.fillStyle(fill, 1);
    g.fillEllipse(X(cx), Y(cy), W(rx * 2), H(ry * 2));
    if (outline) {
      g.lineStyle(LINE, ink, 1);
      g.strokeEllipse(X(cx), Y(cy), W(rx * 2), H(ry * 2));
    }
  };

  // tail
  g.fillStyle(c.body, 1);
  g.lineStyle(LINE, ink, 1);
  g.fillTriangle(X(10), Y(48), X(0), Y(40), X(6), Y(56));
  g.strokeTriangle(X(10), Y(48), X(0), Y(40), X(6), Y(56));
  // body and belly
  ellipse(58, 46, 50, 23, c.body);
  ellipse(66, 54, 38, 13, c.belly, false);
  // feet
  ellipse(22, 66, 9, 4.5, BEAK);
  ellipse(44, 68, 9, 4.5, BEAK);
  // head
  ellipse(100, 36, 16, 16, c.body);
  ellipse(104, 40, 10, 9, c.belly, false);
  // flipper
  ellipse(62, 52, 17, 5.5, c.body);
  // beak
  g.fillStyle(BEAK, 1);
  g.lineStyle(LINE, ink, 1);
  g.fillTriangle(X(113), Y(39), X(125), Y(43), X(113), Y(47));
  g.strokeTriangle(X(113), Y(39), X(125), Y(43), X(113), Y(47));
  // eye and cheek
  g.fillStyle(ink, 1);
  g.fillCircle(X(105), Y(35), 2.6 * s * 2);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(X(106), Y(34), 1 * s * 2);
  g.fillStyle(BLUSH, 1);
  g.fillCircle(X(97), Y(43), 3.4 * s * 2);

  if (look.hat) drawHat(g, look.hat, X(100), Y(22), f, s * 2);
}

function drawHat(g: Phaser.GameObjects.Graphics, hat: HatId, x: number, y: number, f: 1 | -1, k: number): void {
  g.lineStyle(LINE, COLORS.ink, 1);
  if (hat === 'beanie') {
    g.fillStyle(COLORS.pink, 1);
    g.fillEllipse(x, y, 18 * k, 12 * k);
    g.strokeEllipse(x, y, 18 * k, 12 * k);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x + 1 * f * k, y - 8 * k, 3.2 * k);
    g.strokeCircle(x + 1 * f * k, y - 8 * k, 3.2 * k);
  } else {
    g.fillStyle(COLORS.butter, 1);
    const w = 9 * k;
    const h = 8 * k;
    g.beginPath();
    g.moveTo(x - w, y + h * 0.6);
    g.lineTo(x - w, y - h * 0.4);
    g.lineTo(x - w / 2, y + h * 0.1);
    g.lineTo(x, y - h * 0.8);
    g.lineTo(x + w / 2, y + h * 0.1);
    g.lineTo(x + w, y - h * 0.4);
    g.lineTo(x + w, y + h * 0.6);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }
}
