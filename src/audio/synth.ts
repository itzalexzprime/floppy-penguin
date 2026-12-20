/** C major pentatonic, C4 to A4, in Hz. */
export const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0];
const OCTAVES = [0.5, 1, 2];
const BEAT_MS = 520;

/** A gentle, deterministic melody: 4 notes per bar, random-walking through the scale. */
export function pentatonicLoop(bars: number): number[] {
  const notes: number[] = [];
  let idx = 2;
  let seed = 7;
  for (let i = 0; i < bars * 4; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const step = (seed >> 8) % 3 - 1;
    idx = Math.min(Math.max(idx + step, 0), PENTATONIC.length - 1);
    const octave = i % 8 === 0 ? OCTAVES[0]! : i % 4 === 3 ? OCTAVES[2]! : OCTAVES[1]!;
    notes.push(PENTATONIC[idx]! * octave);
  }
  return notes;
}

export class Sfx {
  private readonly master: GainNode;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private readonly melody = pentatonicLoop(8);
  private noiseBuffer: AudioBuffer | null = null;

  constructor(private readonly ctx: AudioContext, private readonly getMuted: () => boolean) {
    this.master = ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(ctx.destination);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, delay = 0): void {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, freq: number): void {
    const t = this.ctx.currentTime;
    if (!this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  private audible(): boolean {
    if (this.getMuted()) return false;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return true;
  }

  charge(power: number): void {
    if (!this.audible()) return;
    this.tone(170 + power * 260, 0.1, 'triangle', 0.07);
  }

  jump(): void {
    if (!this.audible()) return;
    this.tone(280, 0.16, 'sine', 0.12, 620);
  }

  land(impact: number): void {
    if (!this.audible()) return;
    this.tone(130, 0.16, 'sine', 0.1 + impact * 0.12, 55);
    this.noise(0.1, 0.05 + impact * 0.06, 900);
  }

  slide(speed: number): void {
    if (!this.audible()) return;
    this.noise(0.14, Math.min(0.05, 0.012 * speed), 2600);
  }

  checkpoint(): void {
    if (!this.audible()) return;
    [659.25, 783.99, 987.77].forEach((f, i) => this.tone(f, 0.28, 'sine', 0.1, undefined, i * 0.09));
  }

  summit(): void {
    if (!this.audible()) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, undefined, i * 0.14));
  }

  startMusic(): void {
    if (this.musicTimer) return;
    this.musicTimer = setInterval(() => {
      const note = this.melody[this.musicStep % this.melody.length]!;
      this.musicStep++;
      if (this.audible()) this.tone(note, 0.9, 'triangle', 0.035);
    }, BEAT_MS);
  }

  stopMusic(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}
