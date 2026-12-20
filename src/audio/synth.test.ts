import { describe, it, expect, vi } from 'vitest';
import { Sfx, pentatonicLoop, PENTATONIC } from './synth';

function fakeCtx() {
  const made = { osc: 0, noise: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'running',
    destination: {},
    createOscillator: () => { made.osc++; return { type: '', frequency: param(), connect() {}, start() {}, stop() {} }; },
    createGain: () => ({ gain: param(), connect() {} }),
    createBuffer: () => ({ getChannelData: () => new Float32Array(16) }),
    createBufferSource: () => { made.noise++; return { buffer: null, connect() {}, start() {}, stop() {} }; },
    createBiquadFilter: () => ({ type: '', frequency: param(), Q: param(), connect() {} }),
    resume: () => Promise.resolve(),
  };
  return { ctx: ctx as unknown as AudioContext, made };
}

describe('Sfx', () => {
  it('creates no nodes while muted', () => {
    const { ctx, made } = fakeCtx();
    const sfx = new Sfx(ctx, () => true);
    sfx.charge(0.5); sfx.jump(); sfx.land(1); sfx.slide(5); sfx.checkpoint(); sfx.summit();
    expect(made.osc + made.noise).toBe(0);
  });
  it('plays tones when unmuted', () => {
    const { ctx, made } = fakeCtx();
    const sfx = new Sfx(ctx, () => false);
    sfx.land(1);
    expect(made.osc).toBeGreaterThanOrEqual(1);
    sfx.checkpoint();
    expect(made.osc).toBeGreaterThanOrEqual(3);
    sfx.summit();
    expect(made.osc).toBeGreaterThanOrEqual(8);
  });
  it('slide uses a noise burst', () => {
    const { ctx, made } = fakeCtx();
    new Sfx(ctx, () => false).slide(6);
    expect(made.noise).toBe(1);
  });
  it('music ticks play notes and stop cleanly', () => {
    vi.useFakeTimers();
    const { ctx, made } = fakeCtx();
    const sfx = new Sfx(ctx, () => false);
    sfx.startMusic();
    vi.advanceTimersByTime(2000);
    const played = made.osc;
    expect(played).toBeGreaterThanOrEqual(3);
    sfx.stopMusic();
    vi.advanceTimersByTime(3000);
    expect(made.osc).toBe(played);
    vi.useRealTimers();
  });
  it('music is silent but keeps time while muted', () => {
    vi.useFakeTimers();
    const { ctx, made } = fakeCtx();
    let muted = true;
    const sfx = new Sfx(ctx, () => muted);
    sfx.startMusic();
    vi.advanceTimersByTime(2000);
    expect(made.osc).toBe(0);
    muted = false;
    vi.advanceTimersByTime(2000);
    expect(made.osc).toBeGreaterThan(0);
    sfx.stopMusic();
    vi.useRealTimers();
  });
});

describe('pentatonicLoop', () => {
  it('only uses pentatonic notes across octaves', () => {
    const notes = pentatonicLoop(4);
    expect(notes).toHaveLength(16);
    for (const n of notes) {
      const ok = [0.5, 1, 2].some((o) => PENTATONIC.some((p) => Math.abs(n - p * o) < 1e-6));
      expect(ok).toBe(true);
    }
  });
  it('is deterministic', () => {
    expect(pentatonicLoop(8)).toEqual(pentatonicLoop(8));
  });
});
