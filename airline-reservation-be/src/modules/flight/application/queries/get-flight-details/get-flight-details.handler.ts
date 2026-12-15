import { Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import { FlightNotFoundException } from '../../../domain/exceptions/flight-not-found.exception';
import { GetFlightDetailsQuery } from './get-flight-details.query';
import type { FlightDetailsDto } from './flight-details.dto';

// Reads straight off the persistence model, like GetFlightSeatMapHandler.
// Departed flights are returned too: callers use this for past bookings.
@QueryHandler(GetFlightDetailsQuery)
@Injectable()
export class GetFlightDetailsHandler implements IQueryHandler<
  GetFlightDetailsQuery,
  FlightDetailsDto
> {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: GetFlightDetailsQuery): Promise<FlightDetailsDto> {
    const flight = await this.prisma.flightModel.findUnique({
      where: { domainId: query.flightId },
      select: {
        flightNumber: true,
        originAirport: true,
        destAirport: true,
        departureTime: true,
        arrivalTime: true,
      },
    });
    if (!flight) {
      throw new FlightNotFoundException(query.flightId);
    }

    return {
      flightNumber: flight.flightNumber,
      origin: flight.originAirport,
      destination: flight.destAirport,
      departureTime: flight.departureTime.toISOString(),
      arrivalTime: flight.arrivalTime.toISOString(),
    };
  }
}
