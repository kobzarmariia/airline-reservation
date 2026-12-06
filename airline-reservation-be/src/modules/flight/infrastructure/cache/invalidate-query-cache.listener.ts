import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SeatsHeld } from '../../domain/events/seats-held.event';
import { SeatsReleased } from '../../domain/events/seats-released.event';
import { SeatsConfirmed } from '../../domain/events/seats-confirmed.event';
import type { QueryCachePort } from '../../application/ports/query-cache.port';
import { QUERY_CACHE_PORT } from '../../application/ports/query-cache.port';
import {
  FLIGHT_SEARCH_CACHE_NAMESPACE,
  seatMapCacheKey,
} from '../../application/queries/shared/query-cache-keys';

// Evicts cached query results whenever a seat command changes availability:
// the flight's own seat map entry is deleted outright, and the whole search
// cache is retired by bumping its generation (search keys are criteria
// hashes, so there's no per-flight key to delete).
//
// Search entries can still be briefly stale: SyncSearchIndexListener updates
// Elasticsearch concurrently with this listener and ES only exposes writes
// after its refresh interval, so a search racing that window can re-cache
// pre-update results. FLIGHT_SEARCH_CACHE_TTL_SECONDS bounds the staleness.
@Injectable()
export class InvalidateQueryCacheListener {
  constructor(
    @Inject(QUERY_CACHE_PORT)
    private readonly cache: QueryCachePort,
  ) {}

  @OnEvent('SeatsHeld')
  async onSeatsHeld(event: SeatsHeld): Promise<void> {
    await this.invalidate(event.flightId);
  }

  @OnEvent('SeatsReleased')
  async onSeatsReleased(event: SeatsReleased): Promise<void> {
    await this.invalidate(event.flightId);
  }

  @OnEvent('SeatsConfirmed')
  async onSeatsConfirmed(event: SeatsConfirmed): Promise<void> {
    await this.invalidate(event.flightId);
  }

  private async invalidate(flightId: string): Promise<void> {
    await Promise.all([
      this.cache.delete(seatMapCacheKey(flightId)),
      this.cache.bumpGeneration(FLIGHT_SEARCH_CACHE_NAMESPACE),
    ]);
  }
}
