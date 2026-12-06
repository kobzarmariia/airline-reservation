import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import { FlightNotFoundException } from '../../../domain/exceptions/flight-not-found.exception';
import { SeatStatus } from '../../../domain/value-objects/seat-status.vo';
import type { CacheEntry, QueryCachePort } from '../../ports/query-cache.port';
import { QUERY_CACHE_PORT } from '../../ports/query-cache.port';
import { projectSeatStatus } from '../shared/project-seat-status';
import {
  SEAT_MAP_CACHE_TTL_SECONDS,
  seatMapCacheKey,
} from '../shared/query-cache-keys';
import { GetFlightSeatMapQuery } from './get-flight-seat-map.query';
import { FlightSeatMapDto, FlightSeatMapSeatDto } from './flight-seat-map.dto';

// Reads straight off the persistence model instead of loading the Flight
// aggregate — the seat map is a display projection, not something that
// needs to go through domain invariants, and skipping the aggregate keeps
// this a single flat read.
//
// Cached (cache-aside) per flight; InvalidateQueryCacheListener drops the
// entry whenever a seat command changes this flight.
@QueryHandler(GetFlightSeatMapQuery)
@Injectable()
export class GetFlightSeatMapHandler implements IQueryHandler<
  GetFlightSeatMapQuery,
  FlightSeatMapDto
> {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(QUERY_CACHE_PORT)
    private readonly cache: QueryCachePort,
  ) {}

  async execute(query: GetFlightSeatMapQuery): Promise<FlightSeatMapDto> {
    return this.cache.getOrLoad(seatMapCacheKey(query.flightId), () =>
      this.load(query.flightId),
    );
  }

  private async load(flightId: string): Promise<CacheEntry<FlightSeatMapDto>> {
    const flight = await this.prisma.flightModel.findUnique({
      where: { domainId: flightId },
    });
    if (!flight) {
      throw new FlightNotFoundException(flightId);
    }

    const now = new Date();
    // A hold lapsing flips its seats back to AVAILABLE in the projection
    // without any command running (so no invalidation event fires) — never
    // let a cached entry outlive the earliest still-active hold.
    let ttlSeconds = SEAT_MAP_CACHE_TTL_SECONDS;
    let availableSeats = 0;
    let heldSeats = 0;
    let occupiedSeats = 0;

    // Sensitive hold details (holdId, raw holdExpiresAt) intentionally stay
    // out of FlightSeatMapSeatDto — this is a general-audience seat map, not
    // an owner-scoped hold view.
    const seats = flight.seats.map((seat) => {
      const status = projectSeatStatus(seat, now);
      if (status === SeatStatus.AVAILABLE) {
        availableSeats++;
      } else if (status === SeatStatus.HELD) {
        heldSeats++;
        if (seat.holdExpiresAt) {
          const secondsUntilExpiry = Math.ceil(
            (seat.holdExpiresAt.getTime() - now.getTime()) / 1000,
          );
          ttlSeconds = Math.min(ttlSeconds, secondsUntilExpiry);
        }
      } else {
        occupiedSeats++;
      }

      return new FlightSeatMapSeatDto({
        seatNumber: seat.seatNumber,
        status,
        cabinClass: seat.seatClass,
        price: seat.price,
      });
    });

    const value = new FlightSeatMapDto({
      flightId: flight.domainId,
      flightNumber: flight.flightNumber,
      origin: flight.originAirport,
      destination: flight.destAirport,
      departureTime: flight.departureTime.toISOString(),
      seats,
      totalSeats: seats.length,
      availableSeats,
      heldSeats,
      occupiedSeats,
    });
    return { value, ttlSeconds };
  }
}
