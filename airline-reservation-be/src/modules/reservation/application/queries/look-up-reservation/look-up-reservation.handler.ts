import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RESERVATION_REPOSITORY_PORT } from '../../../domain/repositories/reservation.repository.interface';
import type { ReservationRepositoryPort } from '../../../domain/repositories/reservation.repository.interface';
import { Reservation } from '../../../domain/models/reservation.aggregate';
import { ReservationId } from '../../../domain/value-objects/reservation-id.vo';
import { ReservationStatus } from '../../../domain/value-objects/reservation-status.vo';
import { InvalidReservationIdException } from '../../../domain/exceptions/invalid-reservation-id.exception';
import { BookingNotFoundException } from '../../exceptions/booking-not-found.exception';
import { FLIGHT_INVENTORY_PORT } from '../../ports/flight-inventory.port';
import type { FlightInventoryPort } from '../../ports/flight-inventory.port';
import { LookUpReservationQuery } from './look-up-reservation.query';
import {
  BookingDetailsDto,
  BookingFlightDto,
  BookingPassengerDto,
} from './booking-details.dto';

@QueryHandler(LookUpReservationQuery)
@Injectable()
export class LookUpReservationHandler implements IQueryHandler<
  LookUpReservationQuery,
  BookingDetailsDto
> {
  constructor(
    @Inject(RESERVATION_REPOSITORY_PORT)
    private readonly reservationRepository: ReservationRepositoryPort,
    @Inject(FLIGHT_INVENTORY_PORT)
    private readonly flightInventory: FlightInventoryPort,
  ) {}

  async execute(query: LookUpReservationQuery): Promise<BookingDetailsDto> {
    const reservation = await this.findReservation(query.reservationId);
    if (!reservation?.hasPassengerWithEmail(query.email)) {
      throw new BookingNotFoundException();
    }

    const flight = await this.flightInventory.getFlightDetails(
      reservation.getFlightId(),
    );

    const status = reservation.getStatusAt(new Date());
    const totalPrice = reservation.getTotalPrice();

    return new BookingDetailsDto({
      reservationId: reservation.getId().value,
      status,
      paymentDeadline:
        status === ReservationStatus.PENDING
          ? reservation.getHoldExpiresAt().toISOString()
          : null,
      totalPriceAmount: totalPrice.amount,
      totalPriceCurrency: totalPrice.currency,
      flight: new BookingFlightDto(flight),
      passengers: reservation.getSeatAssignments().map(
        ({ passenger, seatNumber, price }) =>
          new BookingPassengerDto({
            firstName: passenger.firstName,
            lastName: passenger.lastName,
            seatNumber,
            priceAmount: price.amount,
            priceCurrency: price.currency,
          }),
      ),
    });
  }

  // An ID that isn't a UUID v4 can't belong to any reservation, so it counts
  // as not found rather than as invalid input.
  private async findReservation(value: string): Promise<Reservation | null> {
    let id: ReservationId;
    try {
      id = ReservationId.create(value.trim().toLowerCase());
    } catch (error) {
      if (error instanceof InvalidReservationIdException) {
        return null;
      }
      throw error;
    }
    return this.reservationRepository.findById(id);
  }
}
