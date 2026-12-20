import Phaser from 'phaser';
import type { Zone } from '../game/level/types';
import { COLORS } from '../theme';
export { skyAt, mixColor } from './sky';

function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Layer = { sf: number; base: number; amp: number; color: (z: Zone) => number; step: number };
const LAYERS: Layer[] = [
  { sf: 0.12, base: 260, amp: 270, color: (z) => z.palette.far, step: 150 },
  { sf: 0.28, base: 360, amp: 210, color: (z) => z.palette.mid, step: 120 },
  { sf: 0.5, base: 470, amp: 140, color: (z) => z.palette.near, step: 90 },
];

export class Backdrop {
  private aurora: Phaser.GameObjects.Graphics;
  private auroraBands = 0;
  private clouds: { g: Phaser.GameObjects.Graphics; phase: number; speed: number }[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly zones: Zone[]) {
    zones.forEach((zone, zi) => {
      const first = zone.platforms[0]!.y;
      const last = zone.platforms[zone.platforms.length - 1]!.y;
      const centerY = (first + last) / 2;
      LAYERS.forEach((layer, li) => {
        const r = rng(zi * 31 + li * 7 + 5);
        const g = scene.add.graphics().setScrollFactor(1, layer.sf).setDepth(-30 + li * 10 + (zones.length - zi));
        const baseY = centerY * layer.sf + layer.base;
        g.fillStyle(layer.color(zone), 1);
        g.fillRect(-700, baseY, 2400, 1400);
        for (let x = -700; x <= 1700; x += layer.step) {
          const peak = baseY - layer.amp * (0.25 + r() * 0.75);
          g.fillTriangle(x - layer.step * 0.15, baseY + 2, x + layer.step * 1.15, baseY + 2, x + layer.step / 2, peak);
        }
      });
    });
    this.buildClouds();
    this.aurora = scene.add.graphics().setScrollFactor(0).setDepth(-40);
  }

  private buildClouds(): void {
    this.zones.forEach((zone, zi) => {
      const first = zone.platforms[0]!.y;
      const last = zone.platforms[zone.platforms.length - 1]!.y;
      const r = rng(900 + zi);
      for (let i = 0; i < 5; i++) {
        const sf = 0.2 + r() * 0.25;
        const g = this.scene.add.graphics().setScrollFactor(1, sf).setDepth(-35);
        const w = 90 + r() * 90;
        const y = (first + (last - first) * (i / 5 + r() * 0.15)) * sf - 120 + r() * 360;
        g.fillStyle(0xffffff, 0.8);
        g.fillEllipse(0, 14, w, 26);
        g.fillCircle(-w * 0.18, 4, w * 0.2);
        g.fillCircle(w * 0.1, -2, w * 0.26);
        g.fillCircle(w * 0.3, 8, w * 0.16);
        g.setPosition(0, y);
        this.clouds.push({ g, phase: r() * 1400, speed: 0.004 + r() * 0.006 });
      }
    });
  }

  /** Aurora ribbons fade in as the climb gets higher; one slow ambient sway. */
  update(time: number, altitudeRatio: number): void {
    const cam = this.scene.cameras.main;
    for (const c of this.clouds) c.g.x = ((c.phase + time * c.speed) % 1500) - 250;
    const g = this.aurora;
    g.clear();
    const strength = Phaser.Math.Clamp((altitudeRatio - 0.25) / 0.5, 0, 1) * 0.6;
    if (strength <= 0.01) return;
    const w = cam.width;
    const h = cam.height;
    g.setPosition(w / 2, h / 2).setScale(1 / cam.zoom);
    const colors = [0xffa8c8, 0x8fe0c0, 0xb89cf0];
    colors.forEach((c, i) => {
      g.fillStyle(c, strength);
      g.beginPath();
      const top = -h * 0.5 + i * 40;
      const half = w * 0.75;
      g.moveTo(-half, top);
      for (let x = -half; x <= half; x += 60) {
        g.lineTo(x, top + 60 + Math.sin(x * 0.006 + time * 0.0003 + i * 1.7) * 34);
      }
      for (let x = half; x >= -half; x -= 60) {
        g.lineTo(x, top + 150 + Math.sin(x * 0.005 + time * 0.00025 + i) * 40);
      }
      g.closePath();
      g.fillPath();
    });
    this.auroraBands = colors.length;
  }

  get bands(): number {
    return this.auroraBands;
  }
}

export const BACKDROP_INK = COLORS.ink;
