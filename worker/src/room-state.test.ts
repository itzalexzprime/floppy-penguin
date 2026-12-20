import { describe, it, expect } from 'vitest';
import { RoomState } from './room-state';

describe('RoomState', () => {
  it('first joiner is host', () => {
    const r = new RoomState();
    const a = r.join('a', 'Ann');
    expect(a.ok && a.peer.host).toBe(true);
    const b = r.join('b', 'Bo');
    expect(b.ok && b.peer.host).toBe(false);
  });
  it('refuses a fifth player', () => {
    const r = new RoomState();
    ['a', 'b', 'c', 'd'].forEach((id) => r.join(id, id));
    expect(r.join('e', 'e')).toEqual({ ok: false, code: 'full' });
  });
  it('ignores duplicate ids', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    expect(r.join('a', 'Ann2')).toEqual({ ok: false, code: 'full' });
    expect(r.players()).toHaveLength(1);
  });
  it('host leaving reports hostLeft and promotes nobody', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    r.join('b', 'Bo');
    const res = r.leave('a');
    expect(res.hostLeft).toBe(true);
    expect(r.hostId()).toBeNull();
  });
  it('guest leaving keeps the host', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    r.join('b', 'Bo');
    const res = r.leave('b');
    expect(res.hostLeft).toBe(false);
    expect(r.hostId()).toBe('a');
    expect(r.players()).toHaveLength(1);
  });
  it('only the host changes settings, and only before the start', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    r.join('b', 'Bo');
    expect(r.setSettings('b', 'hardcore', true)).toBe(false);
    expect(r.setSettings('a', 'hardcore', true)).toBe(true);
    expect(r.settings).toEqual({ mode: 'hardcore', ropy: true });
    expect(r.start('b')).toBe(false);
    expect(r.start('a')).toBe(true);
    expect(r.setSettings('a', 'normal', false)).toBe(false);
  });
  it('start needs at least two players', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    expect(r.start('a')).toBe(false);
  });
  it('rate limit allows bursts then blocks', () => {
    const r = new RoomState();
    let allowed = 0;
    for (let i = 0; i < 500; i++) if (r.allow('a', 1000)) allowed++;
    expect(allowed).toBeLessThan(500);
    expect(allowed).toBeGreaterThan(50);
    expect(r.allow('a', 4000)).toBe(true);
  });
  it('new joiners are refused after the start', () => {
    const r = new RoomState();
    r.join('a', 'Ann');
    r.join('b', 'Bo');
    r.start('a');
    expect(r.join('c', 'Cy')).toEqual({ ok: false, code: 'full' });
  });
});
