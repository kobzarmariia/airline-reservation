import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { GetFlightDetailsHandler } from './get-flight-details.handler';
import { GetFlightDetailsQuery } from './get-flight-details.query';
import { FlightNotFoundException } from '../../../domain/exceptions/flight-not-found.exception';
import type { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';

function flightModel(departureTime: Date, arrivalTime: Date) {
  return {
    flightNumber: 'AA1234',
    originAirport: 'JFK',
    destAirport: 'LAX',
    departureTime,
    arrivalTime,
  };
}

describe('GetFlightDetailsHandler', () => {
  let prisma: { flightModel: { findUnique: jest.Mock } };
  let handler: GetFlightDetailsHandler;

  beforeEach(() => {
    prisma = { flightModel: { findUnique: jest.fn() } };
    handler = new GetFlightDetailsHandler(prisma as unknown as PrismaService);
  });

  it('returns the number, route and times of the requested flight', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(
        flightModel(
          new Date('2099-12-01T14:30:00.000Z'),
          new Date('2099-12-01T20:45:00.000Z'),
        ),
      ),
    );

    const result = await handler.execute(new GetFlightDetailsQuery('flight-1'));

    expect(prisma.flightModel.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { domainId: 'flight-1' } }),
    );
    expect(result).toEqual({
      flightNumber: 'AA1234',
      origin: 'JFK',
      destination: 'LAX',
      departureTime: '2099-12-01T14:30:00.000Z',
      arrivalTime: '2099-12-01T20:45:00.000Z',
    });
  });

  it('returns a flight that has already departed', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(
        flightModel(
          new Date('2020-01-01T08:00:00.000Z'),
          new Date('2020-01-01T14:00:00.000Z'),
        ),
      ),
    );

    const result = await handler.execute(new GetFlightDetailsQuery('flight-1'));

    expect(result.departureTime).toBe('2020-01-01T08:00:00.000Z');
    expect(result.arrivalTime).toBe('2020-01-01T14:00:00.000Z');
  });

  it('throws FlightNotFoundException for an unknown flight', async () => {
    prisma.flightModel.findUnique.mockImplementationOnce(() =>
      Promise.resolve(null),
    );

    await expect(
      handler.execute(new GetFlightDetailsQuery('missing')),
    ).rejects.toThrow(FlightNotFoundException);
  });
});
