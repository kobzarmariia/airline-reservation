import {
  it,
  describe,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  jest,
} from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import { ReservationModule } from '../../../reservation.module';
import { RESERVATION_REPOSITORY_PORT } from '../../../domain/repositories/reservation.repository.interface';
import type { ReservationRepositoryPort } from '../../../domain/repositories/reservation.repository.interface';
import { Reservation } from '../../../domain/models/reservation.aggregate';
import { ReservationId } from '../../../domain/value-objects/reservation-id.vo';
import { ReservationStatus } from '../../../domain/value-objects/reservation-status.vo';
import { SeatAssignment } from '../../../domain/value-objects/seat-assignment.vo';
import { PassengerInfo } from '../../../domain/value-objects/passenger-info.vo';
import { Money } from '../../../domain/value-objects/money.vo';
import { FLIGHT_INVENTORY_PORT } from '../../../application/ports/flight-inventory.port';
import type { FlightInventoryPort } from '../../../application/ports/flight-inventory.port';
import { FlightDetailsUnavailableException } from '../../../application/exceptions/flight-details-unavailable.exception';
import { ExpirePendingReservationsWorker } from '../../workers/expire-pending-reservations.worker';

const RESERVATION_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const EMAIL = 'ada@example.com';
const FLIGHT = {
  flightNumber: 'AA1234',
  origin: 'JFK',
  destination: 'LAX',
  departureTime: '2020-02-01T14:30:00.000Z',
  arrivalTime: '2020-02-01T20:45:00.000Z',
};

const reservation = Reservation.reconstitute({
  id: ReservationId.create(RESERVATION_ID),
  flightId: 'flight-1',
  holdId: 'hold-1',
  seatAssignments: [
    SeatAssignment.create(
      '1A',
      PassengerInfo.create({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: EMAIL,
        passportNumber: 'X1234567',
      }),
      Money.create(15000, 'USD'),
    ),
  ],
  totalPrice: Money.create(15000, 'USD'),
  status: ReservationStatus.CONFIRMED,
  holdExpiresAt: new Date('2020-01-01T12:00:00.000Z'),
  paymentId: 'pay_secret',
  cancellationReason: null,
  version: 1,
});

// Runs the real module over HTTP, with only its outside dependencies faked.
describe('ReservationController: POST /reservations/lookup', () => {
  let app: INestApplication<App>;
  const findById = jest.fn<ReservationRepositoryPort['findById']>();
  const getFlightDetails = jest.fn<FlightInventoryPort['getFlightDetails']>();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), ReservationModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(RESERVATION_REPOSITORY_PORT)
      .useValue({ findById })
      .overrideProvider(FLIGHT_INVENTORY_PORT)
      .useValue({ getFlightDetails })
      .overrideProvider(ExpirePendingReservationsWorker)
      .useValue({})
      .compile();

    app = moduleRef.createNestApplication();
    // Same options as main.ts.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    findById
      .mockReset()
      .mockImplementation((id) =>
        Promise.resolve(id.value === RESERVATION_ID ? reservation : null),
      );
    getFlightDetails.mockReset().mockResolvedValue(FLIGHT);
  });

  afterAll(async () => {
    await app.close();
  });

  function lookUp(body: object) {
    return request(app.getHttpServer()).post('/reservations/lookup').send(body);
  }

  it('returns 200 with exactly the BookingDetails contract', async () => {
    const response = await lookUp({
      reservationId: RESERVATION_ID,
      email: EMAIL,
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      reservationId: RESERVATION_ID,
      status: 'CONFIRMED',
      paymentDeadline: null,
      totalPriceAmount: 15000,
      totalPriceCurrency: 'USD',
      flight: FLIGHT,
      passengers: [
        {
          firstName: 'Ada',
          lastName: 'Lovelace',
          seatNumber: '1A',
          priceAmount: 15000,
          priceCurrency: 'USD',
        },
      ],
    });
  });

  it('ignores letter case and surrounding spaces in both fields', async () => {
    const response = await lookUp({
      reservationId: ` ${RESERVATION_ID.toUpperCase()}  `,
      email: '  ADA@Example.com ',
    });

    expect(response.status).toBe(200);
  });

  it('does not read the values from the query string', async () => {
    const response = await request(app.getHttpServer())
      .post('/reservations/lookup')
      .query({ reservationId: RESERVATION_ID, email: EMAIL })
      .send({});

    expect(response.status).toBe(400);
    expect(findById).not.toHaveBeenCalled();
  });

  describe.each(['reservationId', 'email'])('invalid %s', (field) => {
    it.each([
      ['missing', undefined],
      ['null', null],
      ['a number', 42],
      ['an array', ['value']],
      ['empty', ''],
      ['only spaces', '   '],
    ])('returns 400 when it is %s', async (_case, value) => {
      const response = await lookUp({
        reservationId: RESERVATION_ID,
        email: EMAIL,
        [field]: value,
      });

      expect(response.status).toBe(400);
      const { message } = response.body as { message: string[] };
      expect(message.length).toBeGreaterThan(0);
      expect(message.every((text) => text.startsWith(field))).toBe(true);
      expect(findById).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['the ID is unknown', '11111111-1111-4111-8111-111111111111', EMAIL],
    ['the ID is not a UUID v4', 'ABC123', EMAIL],
    ['the email is not on the booking', RESERVATION_ID, 'alan@example.com'],
    ['the email is malformed', RESERVATION_ID, 'not-an-email'],
  ])(
    'returns the same 404 body when %s',
    async (_case, reservationId, email) => {
      const response = await lookUp({ reservationId, email });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        statusCode: 404,
        error: 'BookingNotFoundException',
        message: 'No booking found for this reservation ID and email.',
        path: '/reservations/lookup',
        timestamp: expect.any(String),
      });
      expect(response.text).not.toContain(reservationId);
      expect(response.text).not.toContain(email);
    },
  );

  it('returns 500 when the booking matches but its flight is gone', async () => {
    getFlightDetails.mockRejectedValueOnce(
      new FlightDetailsUnavailableException('flight-1', new Error('gone')),
    );

    const response = await lookUp({
      reservationId: RESERVATION_ID,
      email: EMAIL,
    });

    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({
      statusCode: 500,
      error: 'FlightDetailsUnavailableException',
      path: '/reservations/lookup',
    });
  });
});
