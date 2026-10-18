import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { RedisQueryCacheAdapter } from './redis-query-cache.adapter';
import type { RedisService } from '../../../shared/infrastructure/redis/redis.service';

describe('RedisQueryCacheAdapter', () => {
  let redis: {
    get: jest.Mock<(key: string) => Promise<string | null>>;
    set: jest.Mock<(...args: unknown[]) => Promise<string | null>>;
    eval: jest.Mock<(...args: unknown[]) => Promise<number>>;
    del: jest.Mock;
    incr: jest.Mock;
  };
  let adapter: RedisQueryCacheAdapter;

  beforeEach(() => {
    redis = {
      get: jest.fn(() => Promise.resolve(null)),
      set: jest.fn(() => Promise.resolve('OK')),
      eval: jest.fn(() => Promise.resolve(1)),
      del: jest.fn(() => Promise.resolve(1)),
      incr: jest.fn(() => Promise.resolve(1)),
    };
    adapter = new RedisQueryCacheAdapter(redis as unknown as RedisService);
  });

  it('returns the cached value without calling the loader on a hit', async () => {
    redis.get.mockResolvedValueOnce(JSON.stringify({ seats: 3 }));
    const loader = jest.fn(() =>
      Promise.resolve({ value: { seats: 99 }, ttlSeconds: 30 }),
    );

    const result = await adapter.getOrLoad('key', loader);

    expect(result).toEqual({ seats: 3 });
    expect(loader).not.toHaveBeenCalled();
  });

  it('loads, stores with a jittered TTL, and releases the lock on a miss', async () => {
    const result = await adapter.getOrLoad('key', () =>
      Promise.resolve({ value: { seats: 3 }, ttlSeconds: 100 }),
    );

    expect(result).toEqual({ seats: 3 });
    expect(redis.set).toHaveBeenCalledWith(
      'lock:key',
      expect.any(String),
      'PX',
      expect.any(Number),
      'NX',
    );
    const [key, payload, mode, ttl] = redis.set.mock.calls[1];
    expect([key, payload, mode]).toEqual(['key', '{"seats":3}', 'EX']);
    expect(ttl).toBeGreaterThanOrEqual(100);
    expect(ttl).toBeLessThanOrEqual(110);
    expect(redis.eval).toHaveBeenCalledWith(
      expect.any(String),
      1,
      'lock:key',
      redis.set.mock.calls[0][1],
    );
  });

  it('does not store entries whose TTL has already run out', async () => {
    await adapter.getOrLoad('key', () =>
      Promise.resolve({ value: 1, ttlSeconds: 0 }),
    );

    expect(redis.set).toHaveBeenCalledTimes(1); // the lock only
  });

  it('waits for the lock holder to fill the entry instead of loading', async () => {
    redis.set.mockResolvedValueOnce(null); // lock taken by someone else
    redis.get
      .mockResolvedValueOnce(null) // initial miss
      .mockResolvedValueOnce(JSON.stringify('filled'));
    const loader = jest.fn(() =>
      Promise.resolve({ value: 'own', ttlSeconds: 30 }),
    );

    const result = await adapter.getOrLoad('key', loader);

    expect(result).toBe('filled');
    expect(loader).not.toHaveBeenCalled();
    expect(redis.eval).not.toHaveBeenCalled();
  });

  it('falls through to the loader when Redis is unavailable', async () => {
    redis.get.mockRejectedValue(new Error('Connection is closed.'));

    const result = await adapter.getOrLoad('key', () =>
      Promise.resolve({ value: 'fresh', ttlSeconds: 30 }),
    );

    expect(result).toBe('fresh');
    expect(redis.set).not.toHaveBeenCalled();
  });

  it('treats a missing generation counter as generation 0', async () => {
    await expect(adapter.getGeneration('flight-search')).resolves.toBe(0);
    expect(redis.get).toHaveBeenCalledWith('flight-search:gen');
  });

  it('bumps the generation counter with INCR', async () => {
    await adapter.bumpGeneration('flight-search');

    expect(redis.incr).toHaveBeenCalledWith('flight-search:gen');
  });
});
