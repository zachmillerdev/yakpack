// Small caches kept in a Worker instance's memory, for reads that rarely or never change. Each instance (one per
// Cloudflare location, now and then replaced) has its own, so a cached value is at most `ttlMs` old anywhere.

export interface Memo<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  delete(key: string): void;
}

const all: Map<string, unknown>[] = [];

/** Empty every cache (for tests, which change the database under them). */
export function forgetMemos(): void {
  for (const entries of all) entries.clear();
}

export function memo<T>(ttlMs: number, maxSize = 1_000): Memo<T> {
  const entries = new Map<string, { value: T; at: number }>();
  all.push(entries);
  return {
    get(key) {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (Date.now() - hit.at < ttlMs) return hit.value;
      entries.delete(key);
      return undefined;
    },
    set(key, value) {
      // Full just means lots of different keys: start over rather than track which to drop.
      if (entries.size >= maxSize) entries.clear();
      entries.set(key, { value, at: Date.now() });
    },
    delete(key) {
      entries.delete(key);
    },
  };
}
