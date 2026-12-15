import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { LookUpReservationHandler } from './look-up-reservation.handler';
import { LookUpReservationQuery } from './look-up-reservation.query';
import { ReservationRepositoryPort } from '../../../domain/repositories/reservation.repository.interface';
import {
  ReconstituteReservationProps,
  Reservation,
} from '../../../domain/models/reservation.aggregate';
import { ReservationId } from '../../../domain/value-objects/reservation-id.vo';
import { ReservationStatus } from '../../../domain/value-objects/reservation-status.vo';
import { SeatAssignment } from '../../../domain/value-objects/seat-assignment.vo';
import { PassengerInfo } from '../../../domain/value-objects/passenger-info.vo';
import { Money } from '../../../domain/value-objects/money.vo';
import { BookingNotFoundException } from '../../exceptions/booking-not-found.exception';
import { FlightDetailsUnavailableException } from '../../exceptions/flight-details-unavailable.exception';
import {
  FlightDetails,
  FlightInventoryPort,
} from '../../ports/flight-inventory.port';

const RESERVATION_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const FUTURE = new Date('2099-01-01T12:00:00.000Z');
const PAST = new Date('2020-01-01T12:00:00.000Z');

const FLIGHT: FlightDetails = {
  flightNumber: 'AA1234',
  origin: 'JFK',
  destination: 'LAX',
  departureTime: '2099-02-01T14:30:00.000Z',
  arrivalTime: '2099-02-01T20:45:00.000Z',
};

class InMemoryReservationRepository implements ReservationRepositoryPort {
  private readonly reservationsById = new Map<string, Reservation>();
  readonly save = jest.fn((): Promise<void> => Promise.resolve());

  seed(reservation: Reservation): void {
    this.reservationsById.set(reservation.getId().value, reservation);
  }

  findById(id: ReservationId): Promise<Reservation | null> {
    return Promise.resolve(this.reservationsById.get(id.value) ?? null);
  }

  findByHoldId(): Promise<Reservation | null> {
    return Promise.resolve(null);
  }

  findExpiredPending(): Promise<Reservation[]> {
    return Promise.resolve([]);
  }
}

// Seats are deliberately not in alphabetical order, so that sorting them
// would break the stored-order expectation.
function buildReservation(
  overrides: Partial<ReconstituteReservationProps> = {},
): Reservation {
  return Reservation.reconstitute({
    id: ReservationId.create(RESERVATION_ID),
    flightId: 'flight-1',
    holdId: 'hold-1',
    seatAssignments: [
      SeatAssignment.create(
        '12B',
        PassengerInfo.create({
          firstName: 'Grace',
          lastName: 'Hopper',
          email: 'grace@example.com',
          passportNumber: 'X1234567',
        }),
        Money.create(24900, 'USD'),
      ),
      SeatAssignment.create(
        '1A',
        PassengerInfo.create({
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@example.com',
        }),
        Money.create(15050, 'USD'),
      ),
    ],
    totalPrice: Money.create(39950, 'USD'),
    status: ReservationStatus.PENDING,
    holdExpiresAt: FUTURE,
    paymentId: null,
    cancellationReason: null,
    version: 0,
    ...overrides,
  });
}

function lookUp(reservationId = RESERVATION_ID, email = 'ada@example.com') {
  return new LookUpReservationQuery({ reservationId, email });
}

describe('LookUpReservationHandler', () => {
  let reservationRepository: InMemoryReservationRepository;
  let getFlightDetails: jest.Mock<FlightInventoryPort['getFlightDetails']>;
  let handler: LookUpReservationHandler;

  beforeEach(() => {
    reservationRepository = new InMemoryReservationRepository();
    getFlightDetails = jest.fn(() => Promise.resolve(FLIGHT));
    handler = new LookUpReservationHandler(reservationRepository, {
      getFlightDetails,
    } as unknown as FlightInventoryPort);
  });

  it('returns the booking with its price, flight and passengers in stored order', async () => {
    reservationRepository.seed(buildReservation());

    const result = await handler.execute(lookUp());

    expect(getFlightDetails).toHaveBeenCalledWith('flight-1');
    expect(result).toEqual({
      reservationId: RESERVATION_ID,
      status: 'PENDING',
      paymentDeadline: FUTURE.toISOString(),
      totalPriceAmount: 39950,
      totalPriceCurrency: 'USD',
      flight: FLIGHT,
      passengers: [
        {
          firstName: 'Grace',
          lastName: 'Hopper',
          seatNumber: '12B',
          priceAmount: 24900,
          priceCurrency: 'USD',
        },
        {
          firstName: 'Ada',
          lastName: 'Lovelace',
          seatNumber: '1A',
          priceAmount: 15050,
          priceCurrency: 'USD',
        },
      ],
    });
  });

  it.each(['grace@example.com', 'ada@example.com'])(
    'finds the booking by the email of any passenger: %s',
    async (email) => {
      reservationRepository.seed(buildReservation());

      const result = await handler.execute(lookUp(RESERVATION_ID, email));

      expect(result.reservationId).toBe(RESERVATION_ID);
    },
  );

  it('ignores letter case and surrounding spaces in both values', async () => {
    reservationRepository.seed(buildReservation());

    const result = await handler.execute(
      lookUp(`  ${RESERVATION_ID.toUpperCase()} `, ' ADA@Example.COM  '),
    );

    expect(result.reservationId).toBe(RESERVATION_ID);
  });

  it.each([
    ['an unknown ID', ReservationId.create().value, 'ada@example.com'],
    ['an ID that is not a UUID v4', 'ABC123', 'ada@example.com'],
    ["another booking's email", RESERVATION_ID, 'alan@example.com'],
    ['a malformed email', RESERVATION_ID, 'not-an-email'],
  ])(
    'throws the same BookingNotFoundException for %s',
    async (_case, reservationId, email) => {
      reservationRepository.seed(buildReservation());

      const error = await handler
        .execute(lookUp(reservationId, email))
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BookingNotFoundException);
      expect((error as Error).message).toBe(
        'No booking found for this reservation ID and email.',
      );
      expect(getFlightDetails).not.toHaveBeenCalled();
    },
  );

  it.each([
    [ReservationStatus.PENDING, FUTURE.toISOString()],
    [ReservationStatus.CONFIRMED, null],
    [ReservationStatus.CANCELLED, null],
    [ReservationStatus.EXPIRED, null],
  ])(
    'returns a %s reservation with payment deadline %s',
    async (status, paymentDeadline) => {
      reservationRepository.seed(buildReservation({ status }));

      const result = await handler.execute(lookUp());

      expect(result).toMatchObject({ status, paymentDeadline });
    },
  );

  it('returns a pending reservation past its deadline as EXPIRED without changing what is stored', async () => {
    const reservation = buildReservation({ holdExpiresAt: PAST });
    reservationRepository.seed(reservation);

    const result = await handler.execute(lookUp());

    expect(result).toMatchObject({ status: 'EXPIRED', paymentDeadline: null });
    expect(reservation.getStatus()).toBe(ReservationStatus.PENDING);
    expect(reservationRepository.save).not.toHaveBeenCalled();
  });

  it('leaves emails, passport numbers, payment, hold and cancellation data out', async () => {
    reservationRepository.seed(
      buildReservation({
        status: ReservationStatus.CANCELLED,
        paymentId: 'pay_secret',
        cancellationReason: 'Changed plans.',
      }),
    );

    const json = JSON.stringify(await handler.execute(lookUp()));

    for (const secret of [
      'grace@example.com',
      'ada@example.com',
      'X1234567',
      'pay_secret',
      'hold-1',
      'Changed plans.',
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it('returns a reservation whose flight has departed', async () => {
    const departed = {
      ...FLIGHT,
      departureTime: '2020-02-01T14:30:00.000Z',
      arrivalTime: '2020-02-01T20:45:00.000Z',
    };
    getFlightDetails.mockResolvedValueOnce(departed);
    reservationRepository.seed(
      buildReservation({ status: ReservationStatus.CONFIRMED }),
    );

    const result = await handler.execute(lookUp());

    expect(result).toMatchObject({ status: 'CONFIRMED', flight: departed });
  });

  it('propagates FlightDetailsUnavailableException when the flight is gone', async () => {
    getFlightDetails.mockRejectedValueOnce(
      new FlightDetailsUnavailableException('flight-1', new Error('gone')),
    );
    reservationRepository.seed(buildReservation());

    await expect(handler.execute(lookUp())).rejects.toThrow(
      FlightDetailsUnavailableException,
    );
  });
});
