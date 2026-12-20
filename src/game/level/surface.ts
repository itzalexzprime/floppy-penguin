import { SNOW_FRICTION, iceFriction } from '../physics-params';
import type { Mode } from '../../save/types';
import type { PlatformKind } from './types';

type Surfaced = { friction: number; frictionStatic: number };

/**
 * Matter forces `friction = 1` on every body it makes static, so the friction option is silently
 * dropped. Setting it again after creation is what makes ice slippery.
 */
export function applySurface(body: Surfaced, kind: PlatformKind, mode: Mode): void {
  const slippery = kind === 'ice' || kind === 'slope' || kind === 'crumble';
  body.friction = slippery ? iceFriction(mode) : SNOW_FRICTION;
  body.frictionStatic = slippery ? 0 : 0.8;
}
