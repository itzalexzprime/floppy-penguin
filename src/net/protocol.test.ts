import { describe, it, expect } from 'vitest';
import { parseClientMsg, makeRoomCode, isRoomCode, MAX_MSG_BYTES } from './protocol';

describe('parseClientMsg', () => {
  it('accepts a valid join and sanitizes the name', () => {
    expect(parseClientMsg('{"t":"join","name":"  Pip  "}')).toEqual({ t: 'join', name: 'Pip', skin: 'classic', hat: null });
  });
  it('keeps a valid look and drops invalid ones', () => {
    expect(parseClientMsg('{"t":"join","name":"Pip","skin":"golden","hat":"crown"}')).toEqual({ t: 'join', name: 'Pip', skin: 'golden', hat: 'crown' });
    expect(parseClientMsg('{"t":"join","name":"Pip","skin":"rainbow","hat":"tophat"}')).toEqual({ t: 'join', name: 'Pip', skin: 'classic', hat: null });
  });
  it('rejects a join whose name is empty after cleaning', () => {
    expect(parseClientMsg('{"t":"join","name":"   "}')).toBeNull();
  });
  it('rejects malformed json', () => {
    expect(parseClientMsg('{nope')).toBeNull();
    expect(parseClientMsg('')).toBeNull();
  });
  it('rejects unknown message types', () => {
    expect(parseClientMsg('{"t":"hack"}')).toBeNull();
    expect(parseClientMsg('[]')).toBeNull();
    expect(parseClientMsg('null')).toBeNull();
  });
  it('rejects oversize messages', () => {
    const big = JSON.stringify({ t: 'event', name: 'x', data: 'a'.repeat(MAX_MSG_BYTES) });
    expect(parseClientMsg(big)).toBeNull();
  });
  it('validates settings', () => {
    expect(parseClientMsg('{"t":"settings","mode":"hardcore","ropy":true}')).toEqual({ t: 'settings', mode: 'hardcore', ropy: true });
    expect(parseClientMsg('{"t":"settings","mode":"easy","ropy":true}')).toBeNull();
    expect(parseClientMsg('{"t":"settings","mode":"normal","ropy":"yes"}')).toBeNull();
  });
  it('validates and clamps input', () => {
    const m = parseClientMsg('{"t":"input","seq":3,"kind":"jump","chargeMs":99999,"aim":{"x":1,"y":-1}}');
    expect(m).toEqual({ t: 'input', seq: 3, kind: 'jump', chargeMs: 2000, aim: { x: 1, y: -1 } });
    expect(parseClientMsg('{"t":"input","seq":1,"kind":"fly","chargeMs":1,"aim":{"x":1,"y":1}}')).toBeNull();
    expect(parseClientMsg('{"t":"input","seq":1,"kind":"jump","chargeMs":1,"aim":{"x":"a","y":1}}')).toBeNull();
  });
  it('accepts start', () => {
    expect(parseClientMsg('{"t":"start"}')).toEqual({ t: 'start' });
  });
  it('requires object data for snapshots', () => {
    expect(parseClientMsg('{"t":"snapshot","data":{"players":[]}}')).toEqual({ t: 'snapshot', data: { players: [] } });
    expect(parseClientMsg('{"t":"snapshot","data":5}')).toBeNull();
  });
});

describe('room codes', () => {
  it('makes 4 letters without I or O', () => {
    let n = 0;
    const rand = () => ((n++ * 0.137) % 1);
    for (let i = 0; i < 200; i++) {
      const c = makeRoomCode(rand);
      expect(c).toMatch(/^[A-HJ-NP-Z]{4}$/);
    }
  });
  it('isRoomCode validates and is case-insensitive friendly', () => {
    expect(isRoomCode('ABCD')).toBe(true);
    expect(isRoomCode('abcd')).toBe(false);
    expect(isRoomCode('ABIO')).toBe(false);
    expect(isRoomCode('ABC')).toBe(false);
  });
});
