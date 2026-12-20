export type PlayerSnapshot = { x: number; y: number; vx: number; vy: number; facing: 1 | -1; grounded: boolean };

const TELEPORT_PX = 500;

/** Renders a remote player a little in the past, between two real snapshots. Never extrapolates. */
export class Interpolator {
  private buf: { t: number; s: PlayerSnapshot }[] = [];

  constructor(private readonly delayMs = 100, private readonly maxBuffer = 32) {}

  get size(): number {
    return this.buf.length;
  }

  push(t: number, s: PlayerSnapshot): void {
    const last = this.buf[this.buf.length - 1];
    if (last && t <= last.t) return;
    this.buf.push({ t, s });
    if (this.buf.length > this.maxBuffer) this.buf.splice(0, this.buf.length - this.maxBuffer);
  }

  sample(now: number): PlayerSnapshot | null {
    const n = this.buf.length;
    if (n === 0) return null;
    const rt = now - this.delayMs;
    const first = this.buf[0]!;
    if (rt <= first.t) return first.s;
    const last = this.buf[n - 1]!;
    if (rt >= last.t) return last.s;
    for (let i = 1; i < n; i++) {
      const b = this.buf[i]!;
      if (rt <= b.t) {
        const a = this.buf[i - 1]!;
        if (Math.hypot(b.s.x - a.s.x, b.s.y - a.s.y) > TELEPORT_PX) return rt >= b.t ? b.s : a.s;
        const k = (rt - a.t) / (b.t - a.t);
        const lerp = (p: number, q: number) => p + (q - p) * k;
        return {
          x: lerp(a.s.x, b.s.x), y: lerp(a.s.y, b.s.y), vx: lerp(a.s.vx, b.s.vx), vy: lerp(a.s.vy, b.s.vy),
          facing: k < 0.5 ? a.s.facing : b.s.facing, grounded: k < 0.5 ? a.s.grounded : b.s.grounded,
        };
      }
    }
    return last.s;
  }
}
