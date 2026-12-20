export const VIEW_MIN_W = 900;
export const VIEW_MIN_H = 720;

/** Zoom that always keeps a VIEW_MIN_W x VIEW_MIN_H slice of the world visible. */
export function computeZoom(viewW: number, viewH: number): number {
  const z = Math.min(viewW / VIEW_MIN_W, viewH / VIEW_MIN_H);
  return Math.min(Math.max(z, 0.2), 3);
}
