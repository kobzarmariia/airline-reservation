import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { InvalidateQueryCacheListener } from './invalidate-query-cache.listener';
import { SeatsHeld } from '../../domain/events/seats-held.event';
import { SeatsReleased } from '../../domain/events/seats-released.event';
import { SeatsConfirmed } from '../../domain/events/seats-confirmed.event';
import type { QueryCachePort } from '../../application/ports/query-cache.port';

describe('InvalidateQueryCacheListener', () => {
  let cache: { delete: jest.Mock; bumpGeneration: jest.Mock };
  let listener: InvalidateQueryCacheListener;

  beforeEach(() => {
    cache = {
      delete: jest.fn(() => Promise.resolve()),
      bumpGeneration: jest.fn(() => Promise.resolve()),
    };
    listener = new InvalidateQueryCacheListener(
      cache as unknown as QueryCachePort,
    );
  });

  it.each([
    [
      'SeatsHeld',
      () =>
        listener.onSeatsHeld(
          new SeatsHeld('flight-1', 'hold-1', ['1A'], new Date()),
        ),
    ],
    [
      'SeatsReleased',
      () =>
        listener.onSeatsReleased(
          new SeatsReleased('flight-1', 'hold-1', ['1A']),
        ),
    ],
    [
      'SeatsConfirmed',
      () =>
        listener.onSeatsConfirmed(
          new SeatsConfirmed('flight-1', 'hold-1', ['1A']),
        ),
    ],
  ])(
    'drops the seat map and retires search results on %s',
    async (_name, handle) => {
      await handle();

      expect(cache.delete).toHaveBeenCalledWith('flight:flight-1:seatmap');
      expect(cache.bumpGeneration).toHaveBeenCalledWith('flight-search');
    },
  );
});
