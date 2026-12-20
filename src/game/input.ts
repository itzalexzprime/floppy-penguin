import type { Point } from './physics-params';

export type ChargeResult = { chargeMs: number; aim: Point };

const DEAD_ZONE = 12;

/**
 * Hold to charge, aim at the pointer. The aim is the vector from the penguin (the pivot) to the
 * pointer, so dragging up jumps up. Without a pivot it is measured from where you pressed.
 */
export class ChargeInput {
  private origin: Point | null = null;
  private pivot: Point = { x: 0, y: 0 };
  private current: Point = { x: 0, y: 0 };
  private startedAt = 0;

  get charging(): boolean {
    return this.origin !== null;
  }

  begin(point: Point, now: number, pivot?: Point): void {
    this.origin = { ...point };
    this.current = { ...point };
    this.pivot = { ...(pivot ?? point) };
    this.startedAt = now;
  }

  update(point: Point): void {
    if (this.origin) this.current = { ...point };
  }

  /** The penguin moves on screen (camera follow), so the scene refreshes the pivot each frame. */
  setPivot(pivot: Point): void {
    if (this.origin) this.pivot = { ...pivot };
  }

  chargeMs(now: number): number {
    return this.origin ? Math.max(0, now - this.startedAt) : 0;
  }

  /** Aim vector (pivot to pointer), zero inside the dead zone. */
  aim(): Point {
    if (!this.origin) return { x: 0, y: 0 };
    const dx = this.current.x - this.pivot.x;
    const dy = this.current.y - this.pivot.y;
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
