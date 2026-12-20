import type { Point } from './physics-params';

export type ChargeResult = { chargeMs: number; aim: Point };

const DEAD_ZONE = 12;

/** Slingshot input: pull back from where you pressed; the aim is the reverse of the drag. */
export class ChargeInput {
  private origin: Point | null = null;
  private current: Point = { x: 0, y: 0 };
  private startedAt = 0;

  get charging(): boolean {
    return this.origin !== null;
  }

  begin(point: Point, now: number): void {
    this.origin = { ...point };
    this.current = { ...point };
    this.startedAt = now;
  }

  update(point: Point): void {
    if (this.origin) this.current = { ...point };
  }

  chargeMs(now: number): number {
    return this.origin ? Math.max(0, now - this.startedAt) : 0;
  }

  /** Current aim vector (reverse drag), zero inside the dead zone. */
  aim(): Point {
    if (!this.origin) return { x: 0, y: 0 };
    const dx = this.origin.x - this.current.x;
    const dy = this.origin.y - this.current.y;
    return Math.hypot(dx, dy) < DEAD_ZONE ? { x: 0, y: 0 } : { x: dx, y: dy };
  }

  release(now: number): ChargeResult | null {
    if (!this.origin) return null;
    const result = { chargeMs: this.chargeMs(now), aim: this.aim() };
    this.origin = null;
    return result;
  }

  cancel(): void {
    this.origin = null;
  }
}
