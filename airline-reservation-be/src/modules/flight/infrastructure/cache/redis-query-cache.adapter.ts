import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../shared/infrastructure/redis/redis.service';
import type {
  CacheEntry,
  QueryCachePort,
} from '../../application/ports/query-cache.port';

// Up to +10% random TTL so entries written together (e.g. after a deploy or
// a generation bump) don't all expire in the same instant and stampede the
// backing store at once.
const TTL_JITTER_RATIO = 0.1;

// Upper bound on how long one caller may hold the rebuild lock — long enough
// for a slow Elasticsearch/Mongo read, short enough that a crashed holder
// doesn't block rebuilds for long.
const LOCK_TTL_MS = 5_000;
const LOCK_WAIT_INTERVAL_MS = 50;
const LOCK_WAIT_ATTEMPTS = 20;

// Deletes the lock only if it still holds our token, so a caller whose lock
// already expired can't release a lock some other caller now owns.
const RELEASE_LOCK_SCRIPT = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0
`;

const UNAVAILABLE = Symbol('RedisUnavailable');

@Injectable()
export class RedisQueryCacheAdapter implements QueryCachePort {
  private readonly logger = new Logger(RedisQueryCacheAdapter.name);

  constructor(private readonly redis: RedisService) {}

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<CacheEntry<T>>,
  ): Promise<T> {
    const cached = await this.tryRedis(() => this.redis.get(key));
    if (cached === UNAVAILABLE) {
      return (await loader()).value;
    }
    if (cached !== null) {
      return JSON.parse(cached) as T;
    }

    // Cache miss: only one caller per key rebuilds; the rest briefly wait for
    // it to populate the entry instead of all hitting the backing store.
    const lockKey = `lock:${key}`;
    const token = randomUUID();
    const acquired =
      (await this.tryRedis(() =>
        this.redis.set(lockKey, token, 'PX', LOCK_TTL_MS, 'NX'),
      )) === 'OK';

    if (!acquired) {
      const filled = await this.waitForEntry(key);
      if (filled !== null) {
        return JSON.parse(filled) as T;
      }
      // Holder is slow or gone — load ourselves rather than fail the query.
    }

    try {
      const entry = await loader();
      if (entry.ttlSeconds > 0) {
        await this.tryRedis(() =>
          this.redis.set(
            key,
            JSON.stringify(entry.value),
            'EX',
            withJitter(entry.ttlSeconds),
          ),
        );
      }
      return entry.value;
    } finally {
      if (acquired) {
        await this.tryRedis(() =>
          this.redis.eval(RELEASE_LOCK_SCRIPT, 1, lockKey, token),
        );
      }
    }
  }

  async delete(key: string): Promise<void> {
    await this.tryRedis(() => this.redis.del(key));
  }

  async getGeneration(namespace: string): Promise<number> {
    const value = await this.tryRedis(() =>
      this.redis.get(generationKey(namespace)),
    );
    return value === UNAVAILABLE || value === null ? 0 : Number(value);
  }

  async bumpGeneration(namespace: string): Promise<void> {
    await this.tryRedis(() => this.redis.incr(generationKey(namespace)));
  }

  private async waitForEntry(key: string): Promise<string | null> {
    for (let attempt = 0; attempt < LOCK_WAIT_ATTEMPTS; attempt++) {
      await sleep(LOCK_WAIT_INTERVAL_MS);
      const value = await this.tryRedis(() => this.redis.get(key));
      if (value === UNAVAILABLE) {
        return null;
      }
      if (value !== null) {
        return value;
      }
    }
    return null;
  }

  // The cache is an optimisation, never a dependency: any Redis error is
  // logged and reported as UNAVAILABLE so callers fall through to the loader.
  private async tryRedis<R>(
    operation: () => Promise<R>,
  ): Promise<R | typeof UNAVAILABLE> {
    try {
      return await operation();
    } catch (error) {
      this.logger.warn(
        `Redis query cache unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      return UNAVAILABLE;
    }
  }
}

function generationKey(namespace: string): string {
  return `${namespace}:gen`;
}

function withJitter(ttlSeconds: number): number {
  return Math.ceil(ttlSeconds * (1 + Math.random() * TTL_JITTER_RATIO));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
