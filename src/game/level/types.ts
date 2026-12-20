import type { Point } from '../physics-params';

export type ZoneId = 'foothills' | 'shore' | 'caves' | 'ridge' | 'crystal' | 'summit';
export type PlatformKind = 'snow' | 'ice' | 'crumble' | 'slope' | 'ground';
export type PropKind = 'crystal' | 'drift' | 'seal' | 'puffin' | 'sign' | 'pine' | 'igloo' | 'flag';

export type Platform = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  angle?: number;
};

export type Prop = { kind: PropKind; x: number; y: number };
export type Hazard = { kind: 'gust'; x: number; y: number; w: number; h: number; fx: number };

export type ZonePalette = { sky: number; far: number; mid: number; near: number };

export type Zone = {
  id: ZoneId;
  palette: ZonePalette;
  platforms: Platform[];
  props: Prop[];
  hazards: Hazard[];
  checkpoint: Point;
};
