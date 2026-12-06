import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { GetFlightSeatMapHandler } from './get-flight-seat-map.handler';
import { GetFlightSeatMapQuery } from './get-flight-seat-map.query';
import { FlightNotFoundException } from '../../../domain/exceptions/flight-not-found.exception';
import type { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import type { CacheEntry, QueryCachePort } from '../../ports/query-cache.port';

function flightModel(
  seats: Array<{ status: string; holdExpiresAt: Date | null }>,
) {
  return {
    domainId: 'flight-1',
    flightNumber: 'AA1234',
    originAirport: 'JFK',
    destAirport: 'LAX',
    departureTime: new Date('2026-12-01T14:30:00.000Z'),
    seats: seats.map((seat, index) => ({
      seatNumber: `${index + 1}A`,
      seatClass: 'ECONOMY',
      price: 100,
      ...seat,
    })),
  };
}

describe('GetFlightSeatMapHandler', () => {
  let prisma: { flightModel: { findUnique: jest.Mock } };
  let cache: { getOrLoad: jest.Mock };
  let lastEntry: CacheEntry<unknown> | undefined;
  let handler: GetFlightSeatMapHandler;

  beforeEach(() => {
    prisma = { flightModel: { findUnique: jest.fn() } };
    lastEntry = undefined;
    cache = {
      getOrLoad: jest.fn(
        async (_key: string, loader: () => Promise<CacheEntry<unknown>>) => {
          lastEntry = await loader();
          return lastEntry.value;
        },
      ),
    };
    handler = new GetFlightSeatMapHandler(
      prisma as unknown as PrismaService,
      cache as unknown as QueryCachePort,
    );
  });

  it('caches the seat map under a per-flight key', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(
        flightModel([{ status: 'AVAILABLE', holdExpiresAt: null }]),
      ),
    );

    const result = await handler.execute(new GetFlightSeatMapQuery('flight-1'));

    expect(cache.getOrLoad).toHaveBeenCalledWith(
      'flight:flight-1:seatmap',
      expect.any(Function),
    );
    expect(result.availableSeats).toBe(1);
    expect(lastEntry?.ttlSeconds).toBe(30);
  });

  it('caps the TTL at the earliest active hold expiry', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(
        flightModel([
          { status: 'HELD', holdExpiresAt: new Date(Date.now() + 10_000) },
          { status: 'HELD', holdExpiresAt: new Date(Date.now() + 20_000) },
        ]),
      ),
    );

    await handler.execute(new GetFlightSeatMapQuery('flight-1'));

    expect(lastEntry?.ttlSeconds).toBeLessThanOrEqual(10);
    expect(lastEntry?.ttlSeconds).toBeGreaterThan(0);
  });

  it('ignores already-expired holds when capping the TTL', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(
        flightModel([
          { status: 'HELD', holdExpiresAt: new Date(Date.now() - 5_000) },
        ]),
      ),
    );

    const result = await handler.execute(new GetFlightSeatMapQuery('flight-1'));

    expect(result.availableSeats).toBe(1);
    expect(lastEntry?.ttlSeconds).toBe(30);
  });

  it('throws FlightNotFoundException for an unknown flight', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(null),
    );

    await expect(
      handler.execute(new GetFlightSeatMapQuery('missing')),
    ).rejects.toBeInstanceOf(FlightNotFoundException);
  });
});
