export type KeyValueStore = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** localStorage that never throws: blocked or full storage falls back to memory for this visit. */
export function makeSafeStorage(factory: () => KeyValueStore): KeyValueStore {
  const memory = new Map<string, string>();
  let real: KeyValueStore | null = null;
  try {
    real = factory();
  } catch {
    real = null;
  }
  return {
    getItem(key) {
      try {
        const v = real?.getItem(key) ?? null;
        return v ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem(key, value) {
      memory.set(key, value);
      try {
        real?.setItem(key, value);
      } catch {
        // keep the in-memory copy for this visit
      }
    },
  };
}

export const appStorage: KeyValueStore = makeSafeStorage(() => window.localStorage);
