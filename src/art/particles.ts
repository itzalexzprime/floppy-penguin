import Phaser from 'phaser';

type Puff = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; color: number };

/** Ambient snow, pinned to the camera view. One graphics object, no textures. */
export class SnowField {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly flakes: { u: number; v: number; r: number; speed: number; drift: number }[];

  constructor(scene: Phaser.Scene, count = 70) {
    this.g = scene.add.graphics().setDepth(40);
    this.flakes = Array.from({ length: count }, (_, i) => ({
      u: (i * 0.618034) % 1,
      v: (i * 0.381966 * 7) % 1,
      r: 1.5 + ((i * 37) % 10) / 4,
      speed: 0.00006 + ((i * 13) % 7) * 0.00002,
      drift: ((i * 17) % 9) - 4,
    }));
  }

  update(cam: Phaser.Cameras.Scene2D.Camera, time: number, dt: number): void {
    const view = cam.worldView;
    this.g.clear().fillStyle(0xffffff, 0.85);
    for (const f of this.flakes) {
      f.v = (f.v + f.speed * dt) % 1;
      const sway = Math.sin(time * 0.0006 + f.drift) * 0.012;
      const u = (((f.u + sway + f.drift * 0.00001 * time) % 1) + 1) % 1;
      this.g.fillCircle(view.x + u * view.width, view.y + f.v * view.height, f.r);
    }
  }
}

/** Short-lived dots for landing puffs, slide spray and checkpoint confetti. */
export class Spray {
  private readonly g: Phaser.GameObjects.Graphics;
  private puffs: Puff[] = [];

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(25);
  }

  emit(x: number, y: number, count: number, dir: number, power: number, colors: number[] = [0xffffff, 0xdcebfa]): void {
    for (let i = 0; i < count; i++) {
      this.puffs.push({
        x, y,
        vx: dir * (0.5 + Math.random()) * power + (Math.random() - 0.5) * power,
        vy: -(0.4 + Math.random()) * power * 0.8,
        life: 0,
        max: 320 + Math.random() * 260,
        r: 2 + Math.random() * 3,
        color: colors[i % colors.length]!,
      });
    }
  }

  update(dt: number): void {
    this.g.clear();
    this.puffs = this.puffs.filter((p) => p.life < p.max);
    for (const p of this.puffs) {
      p.life += dt;
      p.vy += 0.0004 * dt * 16;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      const k = 1 - p.life / p.max;
      this.g.fillStyle(p.color, k);
      this.g.fillCircle(p.x, p.y, p.r * (0.5 + k * 0.5));
    }
  }
}
