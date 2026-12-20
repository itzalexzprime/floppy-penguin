/** Base URL of the rooms Worker, or null when co-op is not deployed. */
export function roomsBase(): string | null {
  const fromEnv = import.meta.env.VITE_ROOMS_URL as string | undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (import.meta.env.DEV) return 'http://127.0.0.1:8787';
  return null;
}

export function roomsWsUrl(code: string): string {
  return `${roomsBase()!.replace(/^http/, 'ws')}/room/${code}`;
}
