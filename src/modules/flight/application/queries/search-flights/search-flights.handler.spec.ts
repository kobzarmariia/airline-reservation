import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { SearchFlightsHandler } from './search-flights.handler';
import { SearchFlightsQuery } from './search-flights.query';
import type { FlightSearchIndexPort } from '../../ports/flight-search-index.port';
import type { CacheEntry, QueryCachePort } from '../../ports/query-cache.port';

function document(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    flightId: 'flight-1',
    flightNumber: 'AA1234',
    airlineName: 'American Airlines',
    origin: {
      iata: 'JFK',
      name: 'JFK Airport',
      city: 'New York',
      country: 'US',
    },
    destination: {
      iata: 'LAX',
      name: 'LAX Airport',
      city: 'Los Angeles',
      country: 'US',
    },
    departureTime: '2026-09-01T14:30:00.000Z',
    arrivalTime: '2026-09-01T17:45:00.000Z',
    totalAvailableSeats: 42,
    startingPrice: 199,
    ...overrides,
  };
}

describe('SearchFlightsHandler', () => {
  let searchIndex: { search: jest.Mock };
  let cache: { getOrLoad: jest.Mock; getGeneration: jest.Mock };
  let handler: SearchFlightsHandler;

  beforeEach(() => {
    searchIndex = { search: jest.fn() };
    // Pass-through cache: always a miss, so the loader runs every time.
    cache = {
      getOrLoad: jest.fn(
        async (_key: string, loader: () => Promise<CacheEntry<unknown>>) =>
          (await loader()).value,
      ),
      getGeneration: jest.fn(() => Promise.resolve(3)),
    };
    handler = new SearchFlightsHandler(
      searchIndex as unknown as FlightSearchIndexPort,
      cache as unknown as QueryCachePort,
    );
  });

  it('caches results under the current search generation', async () => {
    searchIndex.search.mockImplementationOnce(() => Promise.resolve([]));

    await handler.execute(new SearchFlightsQuery({ origin: 'JFK' }));

    expect(cache.getGeneration).toHaveBeenCalledWith('flight-search');
    expect(cache.getOrLoad).toHaveBeenCalledWith(
      expect.stringMatching(/^flight-search:v3:[0-9a-f]{40}$/),
      expect.any(Function),
    );
  });

  it('uses the same cache key for equivalent criteria', async () => {
    searchIndex.search.mockImplementation(() => Promise.resolve([]));
    const departureDate = '2026-09-01T00:00:00.000Z';

    await handler.execute(
      new SearchFlightsQuery({
        origin: 'JFK',
        departureDate: new Date(departureDate),
      }),
    );
    await handler.execute(
      new SearchFlightsQuery({
        departureDate: new Date(departureDate),
        origin: 'JFK',
        destination: undefined,
      }),
    );

    const [firstKey] = cache.getOrLoad.mock.calls[0];
    const [secondKey] = cache.getOrLoad.mock.calls[1];
    expect(secondKey).toBe(firstKey);
  });

  it('forwards query criteria to the search index port', async () => {
    searchIndex.search.mockImplementationOnce(() => Promise.resolve([]));
    const departureDate = new Date('2026-09-01T00:00:00.000Z');

    await handler.execute(
      new SearchFlightsQuery({
        origin: 'JFK',
        destination: 'LAX',
        departureDate,
        minAvailableSeats: 2,
        searchText: 'Los Angeles',
      }),
    );

    expect(searchIndex.search).toHaveBeenCalledWith({
      origin: 'JFK',
      destination: 'LAX',
      departureDate,
      minAvailableSeats: 2,
      searchText: 'Los Angeles',
    });
  });

  it('maps indexed documents onto FlightSearchResultDto', async () => {
    searchIndex.search.mockImplementationOnce(() =>
      Promise.resolve([document()]),
    );

    const results = await handler.execute(new SearchFlightsQuery({}));

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      flightId: 'flight-1',
      flightNumber: 'AA1234',
      airlineName: 'American Airlines',
      startingPrice: 199,
      totalAvailableSeats: 42,
    });
    expect(results[0].origin).toMatchObject({ iata: 'JFK', city: 'New York' });
    expect(results[0].destination).toMatchObject({
      iata: 'LAX',
      city: 'Los Angeles',
    });
  });

  it('defaults startingPrice to 0 when the index has no available seat priced', async () => {
    searchIndex.search.mockImplementationOnce(() =>
      Promise.resolve([
        document({ startingPrice: null, totalAvailableSeats: 0 }),
      ]),
    );

    const results = await handler.execute(new SearchFlightsQuery({}));

    expect(results[0].startingPrice).toBe(0);
  });
});
