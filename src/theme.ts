export const COLORS = {
  snow: 0xf2f6fc,
  ice: 0xdcebfa,
  ink: 0x34426b,
  pink: 0xffb5c8,
  butter: 0xffe8a3,
  penguin: 0x8fa3d6,
  backdrop1: 0xc3cfee,
  backdrop2: 0xa9b8e6,
  backdrop3: 0xdde6f7,
} as const;

export const FONT_DISPLAY = 'Baloo 2';
export const FONT_BODY = 'Nunito';

export const hex = (n: number): string => '#' + n.toString(16).padStart(6, '0');

export const FONT_DISPLAY_STACK = `"${FONT_DISPLAY}", "Trebuchet MS", system-ui, sans-serif`;
export const FONT_BODY_STACK = `"${FONT_BODY}", system-ui, sans-serif`;
