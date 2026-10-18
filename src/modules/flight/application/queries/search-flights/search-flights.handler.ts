import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import type { FlightSearchIndexPort } from '../../ports/flight-search-index.port';
import { FLIGHT_SEARCH_INDEX_PORT } from '../../ports/flight-search-index.port';
import type { FlightSearchCriteria } from '../../ports/flight-search-index.port';
import type { QueryCachePort } from '../../ports/query-cache.port';
import { QUERY_CACHE_PORT } from '../../ports/query-cache.port';
import {
  FLIGHT_SEARCH_CACHE_NAMESPACE,
  FLIGHT_SEARCH_CACHE_TTL_SECONDS,
  flightSearchCacheKey,
} from '../shared/query-cache-keys';
import { SearchFlightsQuery } from './search-flights.query';
import {
  AirportSummaryDto,
  FlightSearchResultDto,
} from './flight-search-result.dto';

// Queries the Elasticsearch-backed read model (see FlightSearchIndexPort)
// rather than Mongo/Prisma directly: search needs free-text matching across
// airport/city/country/airline names, which the ES index carries and the
// Mongo FlightModel does not.
//
// Results are cached (cache-aside) under the current search generation;
// InvalidateQueryCacheListener bumps it whenever seat availability changes.
@QueryHandler(SearchFlightsQuery)
@Injectable()
export class SearchFlightsHandler implements IQueryHandler<
  SearchFlightsQuery,
  FlightSearchResultDto[]
> {
  constructor(
    @Inject(FLIGHT_SEARCH_INDEX_PORT)
    private readonly searchIndex: FlightSearchIndexPort,
    @Inject(QUERY_CACHE_PORT)
    private readonly cache: QueryCachePort,
  ) {}

  async execute(query: SearchFlightsQuery): Promise<FlightSearchResultDto[]> {
    const criteria: FlightSearchCriteria = {
      origin: query.origin,
      destination: query.destination,
      departureDate: query.departureDate,
      minAvailableSeats: query.minAvailableSeats,
      searchText: query.searchText,
    };
    const generation = await this.cache.getGeneration(
      FLIGHT_SEARCH_CACHE_NAMESPACE,
    );

    return this.cache.getOrLoad(
      flightSearchCacheKey(generation, criteria),
      async () => ({
        value: await this.search(criteria),
        ttlSeconds: FLIGHT_SEARCH_CACHE_TTL_SECONDS,
      }),
    );
  }

  private async search(
    criteria: FlightSearchCriteria,
  ): Promise<FlightSearchResultDto[]> {
    const documents = await this.searchIndex.search(criteria);

    return documents.map(
      (document) =>
        new FlightSearchResultDto({
          flightId: document.flightId,
          flightNumber: document.flightNumber,
          airlineName: document.airlineName,
          origin: new AirportSummaryDto(document.origin),
          destination: new AirportSummaryDto(document.destination),
          departureTime: document.departureTime,
          arrivalTime: document.arrivalTime,
          startingPrice: document.startingPrice ?? 0,
          totalAvailableSeats: document.totalAvailableSeats,
        }),
    );
  }
}
