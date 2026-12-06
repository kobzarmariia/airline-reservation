import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import { SyncRouteGraphListener } from './sync-route-graph.listener';
import { Flight } from '../../domain/models/flight.aggregate';
import { Seat } from '../../domain/models/seat.entity';
import { FlightId } from '../../domain/value-objects/flight-id.vo';
import { FlightNumber } from '../../domain/value-objects/flight-number.vo';
import { Route } from '../../domain/value-objects/route.vo';
import { Schedule } from '../../domain/value-objects/schedule.vo';
import { Capacity } from '../../domain/value-objects/capacity.vo';
import { SeatNumber } from '../../domain/value-objects/seat-number.vo';
import { SeatsHeld } from '../../domain/events/seats-held.event';
import { SeatsReleased } from '../../domain/events/seats-released.event';
import { SeatsConfirmed } from '../../domain/events/seats-confirmed.event';
import type { FlightRepositoryPort } from '../../domain/repositories/flight.repository.interface';
import type { RouteGraphPort } from '../../application/ports/route-graph.port';

function buildFlight(): Flight {
  const seats = [
    Seat.create(SeatNumber.create('1A'), 'ECONOMY', 150),
    Seat.create(SeatNumber.create('1B'), 'ECONOMY', 120),
    Seat.create(SeatNumber.create('2A'), 'BUSINESS', 900),
  ];
  return Flight.create(
    FlightId.create('flight-1'),
    FlightNumber.create('LH1234'),
    Route.create('FRA', 'JFK'),
    Schedule.create(
      new Date(Date.now() + 60 * 60 * 1000),
      new Date(Date.now() + 8 * 60 * 60 * 1000),
    ),
    Capacity.create({ ECONOMY: 2, BUSINESS: 1, FIRST: 0 }),
    seats,
  );
}

describe('SyncRouteGraphListener', () => {
  let flightRepository: { findById: jest.Mock };
  let routeGraph: { updateAvailability: jest.Mock };
  let listener: SyncRouteGraphListener;

  beforeEach(() => {
    flightRepository = { findById: jest.fn() };
    routeGraph = { updateAvailability: jest.fn() };
    listener = new SyncRouteGraphListener(
      flightRepository as unknown as FlightRepositoryPort,
      routeGraph as unknown as RouteGraphPort,
    );
  });

  it('writes the available seat count and cheapest available price after SeatsHeld', async () => {
    const flight = buildFlight();
    flight.holdSeats([SeatNumber.create('1B')], 'hold-1', new Date());
    flightRepository.findById.mockImplementationOnce(() =>
      Promise.resolve(flight),
    );

    await listener.onSeatsHeld(
      new SeatsHeld('flight-1', 'hold-1', ['1B'], new Date()),
    );

    expect(flightRepository.findById).toHaveBeenCalledWith(
      FlightId.create('flight-1'),
    );
    // 1A (150) and 2A (900) remain available; 1B (120, the cheapest) is held.
    expect(routeGraph.updateAvailability).toHaveBeenCalledWith(
      'flight-1',
      2,
      150,
    );
  });

  it('writes the restored availability after SeatsReleased', async () => {
    const flight = buildFlight();
    flight.holdSeats([SeatNumber.create('1B')], 'hold-1', new Date());
    flight.releaseSeats('hold-1');
    flightRepository.findById.mockImplementationOnce(() =>
      Promise.resolve(flight),
    );

    await listener.onSeatsReleased(
      new SeatsReleased('flight-1', 'hold-1', ['1B']),
    );

    expect(routeGraph.updateAvailability).toHaveBeenCalledWith(
      'flight-1',
      3,
      120,
    );
  });

  it('counts confirmed seats as unavailable after SeatsConfirmed', async () => {
    const flight = buildFlight();
    flight.holdSeats(
      [SeatNumber.create('1A'), SeatNumber.create('1B')],
      'hold-1',
      new Date(),
    );
    flight.confirmSeats('hold-1', new Date());
    flightRepository.findById.mockImplementationOnce(() =>
      Promise.resolve(flight),
    );

    await listener.onSeatsConfirmed(
      new SeatsConfirmed('flight-1', 'hold-1', ['1A', '1B']),
    );

    expect(routeGraph.updateAvailability).toHaveBeenCalledWith(
      'flight-1',
      1,
      900,
    );
  });

  it('writes 0 seats and a null price when the flight is sold out', async () => {
    const flight = buildFlight();
    flight.holdSeats(
      [
        SeatNumber.create('1A'),
        SeatNumber.create('1B'),
        SeatNumber.create('2A'),
      ],
      'hold-1',
      new Date(),
    );
    flightRepository.findById.mockImplementationOnce(() =>
      Promise.resolve(flight),
    );

    await listener.onSeatsHeld(
      new SeatsHeld('flight-1', 'hold-1', ['1A', '1B', '2A'], new Date()),
    );

    expect(routeGraph.updateAvailability).toHaveBeenCalledWith(
      'flight-1',
      0,
      null,
    );
  });

  it('writes nothing for an unknown flight', async () => {
    flightRepository.findById.mockImplementationOnce(() =>
      Promise.resolve(null),
    );

    await listener.onSeatsReleased(
      new SeatsReleased('flight-1', 'hold-1', ['1A']),
    );

    expect(routeGraph.updateAvailability).not.toHaveBeenCalled();
  });
});
