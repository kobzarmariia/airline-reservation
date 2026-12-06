export const QUERY_CACHE_PORT = Symbol('QueryCachePort');

// What a cache-aside loader hands back: the value to serve and cache, plus
// how long it may live. TTL is returned alongside the value (rather than
// fixed per call) so a loader can shorten it based on what it just read —
// e.g. the seat map caps it at the next hold expiry.
export interface CacheEntry<T> {
  readonly value: T;
  readonly ttlSeconds: number;
}

// Query-side cache for read models. Implementations must treat the cache as
// optional: on any cache failure, fall through to `loader` so a cache outage
// degrades latency, never correctness.
export interface QueryCachePort {
  getOrLoad<T>(key: string, loader: () => Promise<CacheEntry<T>>): Promise<T>;
  delete(key: string): Promise<void>;
  // Generation counters namespace keys that can't be invalidated one by one
  // (e.g. search results keyed by a hash of arbitrary criteria): readers
  // embed the current generation in their key, writers bump it, and entries
  // from older generations simply age out via their TTL.
  getGeneration(namespace: string): Promise<number>;
  bumpGeneration(namespace: string): Promise<void>;
}
