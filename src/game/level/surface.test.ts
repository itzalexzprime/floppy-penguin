import { describe, it, expect } from 'vitest';
import Matter from 'matter-js';
import { applySurface } from './surface';
import type { PlatformKind } from './types';
import type { Mode } from '../../save/types';

/** Launch a penguin-shaped body at 6 px/step across a static platform and report how far it slides. */
function slideDistance(kind: PlatformKind, mode: Mode, fixSurface: boolean): number {
  const engine = Matter.Engine.create();
  engine.gravity.y = 1.2;
  const platform = Matter.Bodies.rectangle(500, 18, 4000, 36, { isStatic: true, friction: 0.02, frictionStatic: 0 });
  if (fixSurface) applySurface(platform, kind, mode);
  const penguin = Matter.Bodies.rectangle(100, -14, 54, 28, {
    friction: 1, frictionStatic: 0, frictionAir: 0, restitution: 0, inertia: Infinity,
  });
  Matter.Composite.add(engine.world, [platform, penguin]);
  for (let i = 0; i < 20; i++) Matter.Engine.update(engine, 1000 / 60);
  const startX = penguin.position.x;
  Matter.Body.setVelocity(penguin, { x: 6, y: 0 });
  for (let i = 0; i < 400; i++) Matter.Engine.update(engine, 1000 / 60);
  return penguin.position.x - startX;
}

describe('platform surfaces', () => {
  it('documents the engine quirk: a static body ignores its friction option', () => {
    expect(slideDistance('ice', 'normal', false)).toBeLessThan(10);
  });
  it('ice lets you slide a good way', () => {
    const d = slideDistance('ice', 'normal', true);
    expect(d).toBeGreaterThan(150);
    expect(d).toBeLessThan(400);
  });
  it('hardcore ice slides noticeably further than normal ice', () => {
    expect(slideDistance('ice', 'hardcore', true)).toBeGreaterThan(slideDistance('ice', 'normal', true) * 1.5);
  });
  it('snow stops you almost at once', () => {
    expect(slideDistance('snow', 'normal', true)).toBeLessThan(20);
  });
  it('crumble and slope platforms are slippery like ice', () => {
    expect(slideDistance('crumble', 'normal', true)).toBeGreaterThan(150);
    expect(slideDistance('slope', 'normal', true)).toBeGreaterThan(150);
  });
});
