import type { Mode } from '../save/types';
import type { Zone } from './level/types';
import type { Point } from './physics-params';
import { LEVEL_WIDTH } from './level/validate';
import { PENGUIN_H } from './penguin-size';

const FALL_RESPAWN_PX = 700;

/** Highest zone whose first (rest) platform is at or below the given body y. */
export function zoneIndexAt(zones: Zone[], y: number): number {
  let idx = 0;
  zones.forEach((z, i) => {
    if (y <= z.platforms[0]!.y) idx = i;
  });
  return idx;
}

export class RunState {
  readonly startPoint: Point = { x: LEVEL_WIDTH / 2, y: -PENGUIN_H };
  zoneReached = 0;
  private finished = false;

  constructor(
    readonly mode: Mode,
    private readonly zones: Zone[],
    private readonly startedAt: number,
  ) {}

  /** Returns true when this zone is newly reached. */
  reachZone(i: number): boolean {
    if (i <= this.zoneReached) return false;
    this.zoneReached = i;
    return true;
  }

  respawnPoint(): Point {
    if (this.mode === 'hardcore' || this.zoneReached === 0) return this.startPoint;
    return this.zones[this.zoneReached]!.checkpoint;
  }

  shouldRespawn(bodyY: number): boolean {
    if (this.mode === 'hardcore') return false;
    return bodyY > this.respawnPoint().y + FALL_RESPAWN_PX;
  }

  onSummit(nowMs: number): { timeMs: number } | null {
    if (this.finished) return null;
    this.finished = true;
    return { timeMs: nowMs - this.startedAt };
  }
}
