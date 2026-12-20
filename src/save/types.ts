export type Mode = 'normal' | 'hardcore';
export type HatId = 'beanie' | 'crown';
export type SkinId = 'classic' | 'mint' | 'lilac' | 'golden';

export type SaveData = {
  v: 1;
  username: string;
  muted: boolean;
  hats: HatId[];
  skins: SkinId[];
  equipped: { hat: HatId | null; skin: SkinId };
  best: Record<Mode, number | null>;
};
