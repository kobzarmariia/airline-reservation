import {
  it,
  describe,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  afterEach,
  jest,
} from '@jest/globals';
import { Logger } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { RedisService } from '../../../shared/infrastructure/redis/redis.service';
import { Neo4jService } from '../../../shared/infrastructure/neo4j/neo4j.service';
import { ElasticsearchService } from '../../../shared/infrastructure/elasticsearch/elasticsearch.service';
import { FlightModule } from '../../../flight/flight.module';
import { ExpireSeatHoldsWorker } from '../../../flight/infrastructure/jobs/expire-seat-holds.worker';
import { ReservationModule } from '../../reservation.module';
import { ExpirePendingReservationsWorker } from '../workers/expire-pending-reservations.worker';
import { LookUpReservationQuery } from '../../application/queries/look-up-reservation/look-up-reservation.query';
import { CqrsFlightInventoryAdapter } from './cqrs-flight-inventory.adapter';
import { ConfirmSeatsCommand } from '../../../flight/application/commands/confirm-seats/confirm-seats.command';
import { ReleaseSeatsCommand } from '../../../flight/application/commands/release-seats/release-seats.command';
import { GetFlightSeatMapQuery } from '../../../flight/application/queries/get-flight-seat-map/get-flight-seat-map.query';
import { GetFlightDetailsQuery } from '../../../flight/application/queries/get-flight-details/get-flight-details.query';
import { FlightNotFoundException } from '../../../flight/domain/exceptions/flight-not-found.exception';
import { FlightDetailsUnavailableException } from '../../application/exceptions/flight-details-unavailable.exception';
import { SeatPriceNotFoundException } from '../../application/exceptions/seat-price-not-found.exception';
import { SeatConfirmationUnavailableException } from '../../application/exceptions/seat-confirmation-unavailable.exception';

function seatMap(seats: Array<{ seatNumber: string; price: number }>) {
  return {
    flightId: 'flight-1',
    flightNumber: 'LH1234',
    origin: 'FRA',
    destination: 'JFK',
    departureTime: new Date().toISOString(),
    seats: seats.map((seat) => ({
      seatNumber: seat.seatNumber,
      status: 'HELD',
      cabinClass: 'ECONOMY',
      price: seat.price,
    })),
    totalSeats: seats.length,
    availableSeats: 0,
    heldSeats: seats.length,
    occupiedSeats: 0,
  };
}

describe('CqrsFlightInventoryAdapter', () => {
  let commandBus: { execute: jest.Mock };
  let queryBus: { execute: jest.Mock };
  let adapter: CqrsFlightInventoryAdapter;

  beforeEach(() => {
    commandBus = { execute: jest.fn(() => Promise.resolve(undefined)) };
    queryBus = { execute: jest.fn() };
    adapter = new CqrsFlightInventoryAdapter(
      commandBus as unknown as CommandBus,
      queryBus as unknown as QueryBus,
    );
  });

  describe('getSeatPrices', () => {
    it('dispatches GetFlightSeatMapQuery and normalises prices to integer minor units', async () => {
      queryBus.execute.mockImplementationOnce(() =>
        Promise.resolve(
          seatMap([
            { seatNumber: '1A', price: 150 },
            { seatNumber: '1B', price: 249.5 },
          ]),
        ),
      );

      const prices = await adapter.getSeatPrices('flight-1', ['1A', '1B']);

      const query = queryBus.execute.mock.calls[0][0] as GetFlightSeatMapQuery;
      expect(query).toBeInstanceOf(GetFlightSeatMapQuery);
      expect(query.flightId).toBe('flight-1');
      expect(prices).toEqual([
        { seatNumber: '1A', amountMinorUnits: 15000, currency: 'USD' },
        { seatNumber: '1B', amountMinorUnits: 24950, currency: 'USD' },
      ]);
    });

    it('throws SeatPriceNotFoundException when the seat map has no price for a requested seat', async () => {
      queryBus.execute.mockImplementationOnce(() =>
        Promise.resolve(seatMap([{ seatNumber: '2B', price: 150 }])),
      );

      await expect(adapter.getSeatPrices('flight-1', ['1A'])).rejects.toThrow(
        SeatPriceNotFoundException,
      );
    });
  });

  describe('getFlightDetails', () => {
    let logError: jest.SpiedFunction<Logger['error']>;

    beforeEach(() => {
      logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
    });

    afterEach(() => {
      logError.mockRestore();
    });

    it('dispatches GetFlightDetailsQuery and returns the flight details', async () => {
      const details = {
        flightNumber: 'LH1234',
        origin: 'FRA',
        destination: 'JFK',
        departureTime: '2026-12-01T14:30:00.000Z',
        arrivalTime: '2026-12-01T22:45:00.000Z',
      };
      queryBus.execute.mockImplementationOnce(() => Promise.resolve(details));

      const result = await adapter.getFlightDetails('flight-1');

      const query = queryBus.execute.mock.calls[0][0] as GetFlightDetailsQuery;
      expect(query).toBeInstanceOf(GetFlightDetailsQuery);
      expect(query.flightId).toBe('flight-1');
      expect(result).toEqual(details);
      expect(logError).not.toHaveBeenCalled();
    });

    it.each([
      ['a missing flight', new FlightNotFoundException('flight-1')],
      ['any other failure', new Error('Mongo is down.')],
    ])(
      'translates %s into FlightDetailsUnavailableException carrying the cause',
      async (_case, cause) => {
        queryBus.execute.mockImplementationOnce(() => Promise.reject(cause));

        const error = await adapter
          .getFlightDetails('flight-1')
          .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(FlightDetailsUnavailableException);
        expect(error).toMatchObject({ flightId: 'flight-1', cause });
      },
    );

    it('logs the original failure once, with the flight ID, message and stack', async () => {
      const cause = new Error('Mongo is down.');
      queryBus.execute.mockImplementationOnce(() => Promise.reject(cause));

      await expect(adapter.getFlightDetails('flight-1')).rejects.toThrow(
        FlightDetailsUnavailableException,
      );

      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(
        'Failed to read details of flight "flight-1": Mongo is down.',
        cause.stack,
      );
    });
  });

  describe('confirmSeats', () => {
    it('dispatches ConfirmSeatsCommand', async () => {
      await adapter.confirmSeats('flight-1', 'hold-1');

      const command = commandBus.execute.mock
        .calls[0][0] as ConfirmSeatsCommand;
      expect(command).toBeInstanceOf(ConfirmSeatsCommand);
      expect(command).toMatchObject({ flightId: 'flight-1', holdId: 'hold-1' });
    });

    it('translates any Flight-side failure into SeatConfirmationUnavailableException carrying the cause', async () => {
      const cause = new Error('Hold "hold-1" has expired.');
      commandBus.execute.mockImplementationOnce(() => Promise.reject(cause));

      const error = await adapter
        .confirmSeats('flight-1', 'hold-1')
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SeatConfirmationUnavailableException);
      expect((error as SeatConfirmationUnavailableException).cause).toBe(cause);
      expect((error as SeatConfirmationUnavailableException).flightId).toBe(
        'flight-1',
      );
      expect((error as SeatConfirmationUnavailableException).holdId).toBe(
        'hold-1',
      );
    });
  });

  describe('releaseSeats', () => {
    it('dispatches ReleaseSeatsCommand', async () => {
      await adapter.releaseSeats('flight-1', 'hold-1');

      const command = commandBus.execute.mock
        .calls[0][0] as ReleaseSeatsCommand;
      expect(command).toBeInstanceOf(ReleaseSeatsCommand);
      expect(command).toMatchObject({ flightId: 'flight-1', holdId: 'hold-1' });
    });
  });
});

// Runs a lookup through the real Flight and Reservation modules, so it fails
// when a handler isn't registered. Only the outside clients are faked, and the
// cron workers are left out.
describe('CqrsFlightInventoryAdapter wired to the real FlightModule', () => {
  const RESERVATION_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
  const price = { amount: 15000, currency: 'USD' };
  const prisma = {
    reservationModel: {
      findUnique: jest.fn(() =>
        Promise.resolve({
          domainId: RESERVATION_ID,
          flightId: 'flight-1',
          holdId: 'hold-1',
          status: 'CONFIRMED',
          seatAssignments: [
            {
              seatNumber: '1A',
              passenger: {
                firstName: 'Ada',
                lastName: 'Lovelace',
                email: 'ada@example.com',
                passportNumber: null,
              },
              price,
            },
          ],
          totalPrice: price,
          holdExpiresAt: new Date('2026-11-01T12:00:00.000Z'),
          paymentId: 'pay_1',
          cancellationReason: null,
          version: 1,
        }),
      ),
    },
    flightModel: {
      findUnique: jest.fn(() =>
        Promise.resolve({
          flightNumber: 'LH1234',
          originAirport: 'FRA',
          destAirport: 'JFK',
          departureTime: new Date('2026-12-01T14:30:00.000Z'),
          arrivalTime: new Date('2026-12-01T22:45:00.000Z'),
        }),
      ),
    },
  };
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), FlightModule, ReservationModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(RedisService)
      .useValue({})
      .overrideProvider(Neo4jService)
      .useValue({})
      .overrideProvider(ElasticsearchService)
      .useValue({ indices: { exists: () => Promise.resolve(true) } })
      .overrideProvider(ExpireSeatHoldsWorker)
      .useValue({})
      .overrideProvider(ExpirePendingReservationsWorker)
      .useValue({})
      .compile();
    // Registers the command and query handlers on the buses.
    await moduleRef.init();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it("returns the flight's details for a looked-up reservation", async () => {
    const booking: unknown = await moduleRef.get(QueryBus).execute(
      new LookUpReservationQuery({
        reservationId: RESERVATION_ID,
        email: 'ada@example.com',
      }),
    );

    expect(prisma.flightModel.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { domainId: 'flight-1' } }),
    );
    expect(booking).toMatchObject({
      reservationId: RESERVATION_ID,
      flight: {
        flightNumber: 'LH1234',
        origin: 'FRA',
        destination: 'JFK',
        departureTime: '2026-12-01T14:30:00.000Z',
        arrivalTime: '2026-12-01T22:45:00.000Z',
      },
    });
  });
});
