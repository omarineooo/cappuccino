/**
 * A small in-memory cache for list requests a page repeats every time it mounts.
 *
 * Nothing is shared between tabs and nothing is persisted: it lives as long as the
 * tab does, which is exactly the "came back to this page" case it serves. It is
 * deliberately not a data layer: no revalidation, no subscriptions, no writes. A
 * stale entry only means a page shows the rows it showed a few minutes ago.
 */

export interface QueryCache<T> {
  /** The value for this key, or undefined when it is missing or past its TTL. */
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  clear(): void;
  readonly size: number;
}

export function createQueryCache<T>(ttlMs: number, max = 32): QueryCache<T> {
  /** Insertion order is the recency order: every hit moves its entry to the end. */
  const entries = new Map<string, { at: number; value: T }>();

  return {
    get(key) {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (Date.now() - hit.at > ttlMs) {
        entries.delete(key);
        return undefined;
      }
      entries.delete(key);
      entries.set(key, hit);
      return hit.value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, { at: Date.now(), value });
      // Oldest first: a filter that is no longer on screen is the first to go.
      while (entries.size > max) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
    },
    clear() {
      entries.clear();
    },
    get size() {
      return entries.size;
    },
  };
}

/** Two queries that mean the same thing must give the same key, whatever the property order. */
export function queryKey(query: unknown): string {
  return JSON.stringify(orderKeys(query));
}

function orderKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(orderKeys);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    return Object.keys(source)
      .filter((key) => source[key] !== undefined)
      .sort()
      .reduce<Record<string, unknown>>((sorted, key) => {
        sorted[key] = orderKeys(source[key]);
        return sorted;
      }, {});
  }
  return value;
}
