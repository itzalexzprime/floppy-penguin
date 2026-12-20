export type Mode = 'normal' | 'hardcore';
export type HatId = 'beanie' | 'crown';
export type SkinId = 'classic' | 'mint' | 'lilac' | 'golden';

export type RunSave = { x: number; y: number; zone: number; elapsedMs: number };

export type SaveData = {
  v: 1;
  username: string;
  muted: boolean;
  hats: HatId[];
  skins: SkinId[];
  equipped: { hat: HatId | null; skin: SkinId };
  best: Record<Mode, number | null>;
  runs: Record<Mode, RunSave | null>;
};
