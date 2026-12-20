import type { Mode } from '../../save/types';
import type { Hazard, Platform, PlatformKind, Prop, PropKind, Zone, ZoneId, ZonePalette } from './types';
import { LEVEL_WIDTH } from './validate';

type ZoneSpec = {
  id: ZoneId;
  seed: number;
  count: number;
  gap: [number, number];
  rise: [number, number];
  width: [number, number];
  kinds: Partial<Record<PlatformKind, number>>;
  props: PropKind[];
  palette: ZonePalette;
  gusts?: boolean;
};

const SPECS: ZoneSpec[] = [
  { id: 'foothills', seed: 11, count: 47, gap: [50, 120], rise: [70, 100], width: [190, 260],
    kinds: { snow: 0.85, ice: 0.15 }, props: ['pine', 'drift', 'sign', 'igloo'],
    palette: { sky: 0xdcebfa, far: 0xc3cfee, mid: 0xa9b8e6, near: 0xdde6f7 } },
  { id: 'shore', seed: 23, count: 50, gap: [60, 135], rise: [70, 105], width: [170, 240],
    kinds: { snow: 0.55, ice: 0.35, crumble: 0.1 }, props: ['seal', 'puffin', 'drift', 'sign'],
    palette: { sky: 0xd6eef2, far: 0xb9dbe6, mid: 0x9fc9dc, near: 0xdff2f5 } },
  { id: 'caves', seed: 31, count: 50, gap: [70, 140], rise: [75, 105], width: [150, 220],
    kinds: { snow: 0.35, ice: 0.45, crumble: 0.2 }, props: ['crystal', 'drift', 'crystal'],
    palette: { sky: 0xc9c6ea, far: 0xb3aee0, mid: 0x9d97d4, near: 0xd9d5f2 } },
  { id: 'ridge', seed: 47, count: 50, gap: [75, 145], rise: [70, 105], width: [140, 210],
    kinds: { snow: 0.4, ice: 0.4, slope: 0.2 }, props: ['sign', 'puffin', 'drift'],
    palette: { sky: 0xe3e8f8, far: 0xc9d3f0, mid: 0xafbde8, near: 0xeef1fb }, gusts: true },
  { id: 'crystal', seed: 59, count: 50, gap: [80, 150], rise: [75, 108], width: [130, 200],
    kinds: { snow: 0.2, ice: 0.5, crumble: 0.2, slope: 0.1 }, props: ['crystal', 'drift'],
    palette: { sky: 0xe6d9f2, far: 0xd4c2ea, mid: 0xc1aadf, near: 0xf0e8f8 } },
  { id: 'summit', seed: 71, count: 46, gap: [80, 155], rise: [75, 108], width: [130, 190],
    kinds: { snow: 0.35, ice: 0.4, crumble: 0.15, slope: 0.1 }, props: ['sign', 'crystal', 'drift'],
    palette: { sky: 0xffe8ec, far: 0xf6cfe0, mid: 0xe9b9d4, near: 0xfff3f6 } },
];

const MARGIN = 50;
const THICK = 36;
const REST_WIDTH = 320;

function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: () => number, [lo, hi]: [number, number]) => lo + r() * (hi - lo);

function pickKind(r: () => number, kinds: ZoneSpec['kinds']): PlatformKind {
  const roll = r();
  let acc = 0;
  for (const [kind, weight] of Object.entries(kinds) as [PlatformKind, number][]) {
    acc += weight;
    if (roll <= acc) return kind;
  }
  return 'snow';
}

type Scale = { gap: number; rise: number; width: number };
const SCALES: Record<Mode, Scale> = {
  normal: { gap: 1, rise: 1, width: 1 },
  hardcore: { gap: 1.18, rise: 1.08, width: 0.85 },
};

function buildZone(spec: ZoneSpec, mode: Mode, startCenter: number, startY: number): { zone: Zone; endCenter: number; endY: number } {
  const r = rng(spec.seed);
  const s = SCALES[mode];
  const platforms: Platform[] = [];
  const props: Prop[] = [];
  const hazards: Hazard[] = [];
  let prevCenter = startCenter;
  let prevW = 200;
  let y = startY;
  let dir = prevCenter > LEVEL_WIDTH / 2 ? -1 : 1;

  for (let i = 0; i < spec.count; i++) {
    const rest = i === 0;
    const last = spec.id === 'summit' && i === spec.count - 1;
    const rise = (rest ? 90 : between(r, spec.rise)) * s.rise;
    const w = rest || last ? (last ? 300 : REST_WIDTH) : between(r, spec.width) * s.width;
    const gap = (rest ? 70 : between(r, spec.gap)) * s.gap;
    if (r() < 0.3) dir = -dir;
    let center = prevCenter + dir * (prevW / 2 + w / 2 + gap);
    if (center - w / 2 < MARGIN || center + w / 2 > LEVEL_WIDTH - MARGIN) {
      dir = -dir;
      center = prevCenter + dir * (prevW / 2 + w / 2 + gap);
    }
    center = Math.min(Math.max(center, MARGIN + w / 2), LEVEL_WIDTH - MARGIN - w / 2);
    y -= rise;
    const kind: PlatformKind = rest || last ? 'snow' : pickKind(r, spec.kinds);
    const angle = kind === 'slope' ? (r() < 0.5 ? -0.12 : 0.12) : undefined;
    const platform: Platform = { x: Math.round(center - w / 2), y: Math.round(y), w: Math.round(w), h: THICK, kind, ...(angle ? { angle } : {}) };
    platforms.push(platform);

    if (last) {
      props.push({ kind: 'flag', x: platform.x + platform.w / 2, y: platform.y });
    } else if (r() < 0.9) {
      const pk = spec.props[Math.floor(r() * spec.props.length)]!;
      props.push({ kind: pk, x: Math.round(platform.x + 24 + r() * Math.max(platform.w - 48, 1)), y: platform.y });
    }
    if (spec.gusts && i % 3 === 2 && !rest) {
      hazards.push({ kind: 'gust', x: platform.x - 120, y: platform.y - 280, w: platform.w + 240, h: 280, fx: (i % 2 === 0 ? 1 : -1) * 0.012 });
    }
    prevCenter = platform.x + platform.w / 2;
    prevW = platform.w;
  }

  const first = platforms[0]!;
  const zone: Zone = {
    id: spec.id,
    palette: spec.palette,
    platforms,
    props,
    hazards,
    checkpoint: { x: first.x + first.w / 2, y: first.y - 40 },
  };
  return { zone, endCenter: prevCenter, endY: y };
}

export function getLevel(mode: Mode): Zone[] {
  const ground: Platform = { x: 0, y: 0, w: LEVEL_WIDTH, h: 60, kind: 'ground' };
  const zones: Zone[] = [];
  let center = LEVEL_WIDTH / 2;
  let y = 0;
  SPECS.forEach((spec, idx) => {
    const built = buildZone(spec, mode, center, y);
    if (idx === 0) {
      built.zone.platforms.unshift(ground);
      built.zone.props.push({ kind: 'sign', x: 200, y: 0 }, { kind: 'igloo', x: 820, y: 0 }, { kind: 'pine', x: 90, y: 0 }, { kind: 'drift', x: 500, y: 0 });
    }
    zones.push(built.zone);
    center = built.endCenter;
    y = built.endY;
  });
  return zones;
}

export function summitPlatform(zones: Zone[]): Platform {
  const last = zones[zones.length - 1]!;
  return last.platforms[last.platforms.length - 1]!;
}
