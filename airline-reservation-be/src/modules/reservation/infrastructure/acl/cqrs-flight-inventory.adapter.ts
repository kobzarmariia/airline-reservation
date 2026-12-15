import { Injectable, Logger } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ConfirmSeatsCommand } from '../../../flight/application/commands/confirm-seats/confirm-seats.command';
import { ReleaseSeatsCommand } from '../../../flight/application/commands/release-seats/release-seats.command';
import { GetFlightSeatMapQuery } from '../../../flight/application/queries/get-flight-seat-map/get-flight-seat-map.query';
import type { FlightSeatMapDto } from '../../../flight/application/queries/get-flight-seat-map/flight-seat-map.dto';
import { GetFlightDetailsQuery } from '../../../flight/application/queries/get-flight-details/get-flight-details.query';
import type { FlightDetailsDto } from '../../../flight/application/queries/get-flight-details/flight-details.dto';
import {
  FlightDetails,
  FlightInventoryPort,
  FlightSeatPrice,
} from '../../application/ports/flight-inventory.port';
import { SeatPriceNotFoundException } from '../../application/exceptions/seat-price-not-found.exception';
import { SeatConfirmationUnavailableException } from '../../application/exceptions/seat-confirmation-unavailable.exception';
import { FlightDetailsUnavailableException } from '../../application/exceptions/flight-details-unavailable.exception';

const SEAT_PRICE_CURRENCY = 'USD';
const MINOR_UNITS_PER_UNIT = 100;

// The only class in the Reservation module that talks to the Flight module.
@Injectable()
export class CqrsFlightInventoryAdapter implements FlightInventoryPort {
  private readonly logger = new Logger(CqrsFlightInventoryAdapter.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  async getSeatPrices(
    flightId: string,
    seatNumbers: string[],
  ): Promise<FlightSeatPrice[]> {
    const seatMap = await this.queryBus.execute<
      GetFlightSeatMapQuery,
      FlightSeatMapDto
    >(new GetFlightSeatMapQuery(flightId));

    const priceBySeatNumber = new Map(
      seatMap.seats.map((seat) => [seat.seatNumber, seat.price]),
    );

    return seatNumbers.map((seatNumber) => {
      const price = priceBySeatNumber.get(seatNumber);
      if (price === undefined) {
        throw new SeatPriceNotFoundException(flightId, seatNumber);
      }
      return {
        seatNumber,
        amountMinorUnits: Math.round(price * MINOR_UNITS_PER_UNIT),
        currency: SEAT_PRICE_CURRENCY,
      };
    });
  }

  // Every failure is translated, FlightNotFoundException included: left as is,
  // the Flight filter would answer 404, as if the booking didn't exist. The
  // cause is logged here because the exception filter doesn't log it.
  async getFlightDetails(flightId: string): Promise<FlightDetails> {
    try {
      const flight = await this.queryBus.execute<
        GetFlightDetailsQuery,
        FlightDetailsDto
      >(new GetFlightDetailsQuery(flightId));

      return {
        flightNumber: flight.flightNumber,
        origin: flight.origin,
        destination: flight.destination,
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime,
      };
    } catch (error) {
      this.logger.error(
        `Failed to read details of flight "${flightId}": ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new FlightDetailsUnavailableException(flightId, error);
    }
  }

  async confirmSeats(flightId: string, holdId: string): Promise<void> {
    try {
      await this.commandBus.execute(
        new ConfirmSeatsCommand({ flightId, holdId }),
      );
    } catch (error) {
      throw new SeatConfirmationUnavailableException(flightId, holdId, error);
    }
  }

  async releaseSeats(flightId: string, holdId: string): Promise<void> {
    await this.commandBus.execute(
      new ReleaseSeatsCommand({ flightId, holdId }),
    );
  }
}
