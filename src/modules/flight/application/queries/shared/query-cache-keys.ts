import { createHash } from 'node:crypto';
import type { FlightSearchCriteria } from '../../ports/flight-search-index.port';

// Single source of truth for query cache key layout, shared by the cached
// query handlers (readers) and InvalidateQueryCacheListener (writer) so the
// two can never drift apart.

export const SEAT_MAP_CACHE_TTL_SECONDS = 30;
export const FLIGHT_SEARCH_CACHE_TTL_SECONDS = 60;

// Search results can't be invalidated per flight (one flight appears under
// countless criteria hashes), so they live under a generation counter that
// any seat change bumps — see QueryCachePort.getGeneration.
export const FLIGHT_SEARCH_CACHE_NAMESPACE = 'flight-search';

export function seatMapCacheKey(flightId: string): string {
  return `flight:${flightId}:seatmap`;
}

export function flightSearchCacheKey(
  generation: number,
  criteria: FlightSearchCriteria,
): string {
  // Fixed field order + explicit nulls so equivalent criteria always hash to
  // the same key regardless of how the query object was built. Values are
  // not normalised (e.g. case) because the index itself doesn't treat them
  // as equivalent.
  const canonical = JSON.stringify([
    criteria.origin ?? null,
    criteria.destination ?? null,
    criteria.departureDate?.toISOString() ?? null,
    criteria.minAvailableSeats ?? null,
    criteria.searchText ?? null,
  ]);
  const hash = createHash('sha1').update(canonical).digest('hex');
  return `${FLIGHT_SEARCH_CACHE_NAMESPACE}:v${generation}:${hash}`;
}
