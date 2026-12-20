import { Sfx } from './synth';
import { appStorage } from '../save/storage';
import { loadSave, writeSave } from '../save';

let sfx: Sfx | null = null;
let muted = loadSave(appStorage).muted;

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  writeSave(appStorage, { ...loadSave(appStorage), muted: value });
}

/** Creates the audio engine on the first user gesture (browsers block it earlier). */
export function unlockAudio(): Sfx | null {
  if (sfx) return sfx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  sfx = new Sfx(new Ctor(), isMuted);
  sfx.startMusic();
  return sfx;
}

export function getSfx(): Sfx | null {
  return sfx;
}
