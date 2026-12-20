import type Phaser from 'phaser';
import { COLORS } from '../theme';
import type { PropKind } from '../game/level/types';

type G = Phaser.GameObjects.Graphics;
type Pt = [number, number];

const INK = COLORS.ink;
const LW = 2.5;
const WOOD = 0xcfae93;

function poly(g: G, pts: Pt[], fill: number): void {
  g.fillStyle(fill, 1);
  g.lineStyle(LW, INK, 1);
  g.beginPath();
  g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]![0], pts[i]![1]);
  g.closePath();
  g.fillPath();
  g.strokePath();
}

function blob(g: G, x: number, y: number, w: number, h: number, fill: number): void {
  g.fillStyle(fill, 1);
  g.fillEllipse(x, y, w, h);
  g.lineStyle(LW, INK, 1);
  g.strokeEllipse(x, y, w, h);
}

function dome(g: G, x: number, y: number, rx: number, ry: number, fill: number): void {
  const pts: Pt[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = Math.PI + (Math.PI * i) / 20;
    pts.push([x + rx * Math.cos(t), y + ry * Math.sin(t)]);
  }
  poly(g, pts, fill);
}

function eye(g: G, x: number, y: number, r = 2.4): void {
  g.fillStyle(INK, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(x + r * 0.35, y - r * 0.35, r * 0.4);
}

const MINT = 0xa7d3c8;

function pine(g: G, x: number, y: number): void {
  g.fillStyle(WOOD, 1);
  g.fillRect(x - 5, y - 20, 10, 20);
  g.lineStyle(LW, INK, 1);
  g.strokeRect(x - 5, y - 20, 10, 20);
  poly(g, [[x - 32, y - 18], [x, y - 64], [x + 32, y - 18]], MINT);
  poly(g, [[x - 25, y - 46], [x, y - 86], [x + 25, y - 46]], MINT);
  poly(g, [[x - 18, y - 68], [x, y - 104], [x + 18, y - 68]], MINT);
  g.fillStyle(0xffffff, 1);
  g.fillTriangle(x - 7, y - 92, x, y - 103, x + 7, y - 92);
  g.fillTriangle(x - 10, y - 74, x - 3, y - 85, x + 6, y - 76);
}

function drift(g: G, x: number, y: number): void {
  dome(g, x, y + 1, 42, 22, 0xffffff);
  g.lineStyle(2, 0xdcebfa, 1);
  g.lineBetween(x - 16, y - 10, x + 2, y - 14);
}

function sign(g: G, x: number, y: number): void {
  g.fillStyle(WOOD, 1);
  g.fillRect(x - 3, y - 46, 6, 46);
  g.lineStyle(LW, INK, 1);
  g.strokeRect(x - 3, y - 46, 6, 46);
  g.fillStyle(COLORS.butter, 1);
  g.fillRoundedRect(x - 26, y - 68, 52, 28, 7);
  g.strokeRoundedRect(x - 26, y - 68, 52, 28, 7);
  g.fillStyle(INK, 1);
  g.fillTriangle(x - 9, y - 47, x + 9, y - 47, x, y - 62);
}

function igloo(g: G, x: number, y: number): void {
  dome(g, x, y + 1, 48, 44, 0xeef6ff);
  g.lineStyle(2, 0xb9d3ec, 1);
  g.lineBetween(x - 40, y - 18, x + 40, y - 18);
  g.lineBetween(x - 30, y - 34, x + 30, y - 34);
  g.lineBetween(x - 14, y - 18, x - 14, y - 34);
  g.lineBetween(x + 14, y - 18, x + 14, y - 34);
  dome(g, x + 2, y + 1, 14, 20, 0x5c6c9c);
}

function seal(g: G, x: number, y: number): void {
  const f = Math.round(x) % 2 === 0 ? 1 : -1;
  const X = (dx: number) => x + dx * f;
  poly(g, [[X(-34), y - 18], [X(-52), y - 28], [X(-50), y - 6]], 0xb7b9d6);
  blob(g, X(-4), y - 15, 74, 30, 0xb7b9d6);
  blob(g, X(0), y - 8, 54, 14, 0xf1f1fb);
  blob(g, X(26), y - 25, 32, 28, 0xb7b9d6);
  blob(g, X(22), y - 3, 18, 8, 0xb7b9d6);
  eye(g, X(32), y - 29);
  g.fillStyle(INK, 1);
  g.fillEllipse(X(41), y - 24, 7, 5);
  g.fillStyle(COLORS.pink, 1);
  g.fillCircle(X(25), y - 20, 3.4);
  g.lineStyle(1.5, INK, 1);
  g.lineBetween(X(40), y - 21, X(54), y - 24);
  g.lineBetween(X(40), y - 19, X(54), y - 17);
}

function puffin(g: G, x: number, y: number): void {
  const f = Math.round(x) % 2 === 0 ? 1 : -1;
  const X = (dx: number) => x + dx * f;
  blob(g, X(-8), y - 3, 12, 6, 0xffb59a);
  blob(g, X(8), y - 3, 12, 6, 0xffb59a);
  blob(g, x, y - 20, 30, 38, 0x4b5a85);
  blob(g, X(2), y - 17, 18, 28, 0xffffff);
  blob(g, x, y - 42, 26, 24, 0x4b5a85);
  blob(g, X(3), y - 40, 18, 16, 0xffffff);
  poly(g, [[X(9), y - 45], [X(22), y - 40], [X(9), y - 35]], 0xffb59a);
  eye(g, X(5), y - 45, 2.2);
  g.fillStyle(COLORS.pink, 1);
  g.fillCircle(X(-1), y - 38, 2.8);
}

function crystal(g: G, x: number, y: number): void {
  const prism = (cx: number, h: number, w: number, fill: number) => {
    poly(g, [[cx - w, y], [cx - w, y - h * 0.7], [cx, y - h], [cx + w, y - h * 0.7], [cx + w, y]], fill);
    g.lineStyle(2, 0xffffff, 0.9);
    g.lineBetween(cx - w * 0.45, y - 6, cx - w * 0.45, y - h * 0.62);
  };
  prism(x - 20, 40, 10, 0xa8e6d0);
  prism(x + 20, 34, 9, 0xcdb4f0);
  prism(x, 64, 13, 0xffc2d4);
}

function flag(g: G, x: number, y: number): void {
  dome(g, x, y + 1, 54, 22, 0xffffff);
  g.fillStyle(INK, 1);
  g.fillRect(x - 2.5, y - 126, 5, 124);
  poly(g, [[x + 2, y - 124], [x + 54, y - 106], [x + 2, y - 88]], COLORS.pink);
  g.fillStyle(COLORS.butter, 1);
  g.fillCircle(x, y - 128, 6);
  g.lineStyle(LW, INK, 1);
  g.strokeCircle(x, y - 128, 6);
}

export const PROP_DRAWERS: Record<PropKind, (g: G, x: number, y: number) => void> = {
  pine, drift, sign, igloo, seal, puffin, crystal, flag,
};

export function drawProp(g: G, kind: PropKind, x: number, y: number): void {
  PROP_DRAWERS[kind](g, x, y);
}
