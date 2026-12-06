import { it, describe, expect, beforeEach, jest } from '@jest/globals';
import {
  FindCheapestRouteHandler,
  MAX_RANKED_ITINERARIES,
} from './find-cheapest-route.handler';
import { FindCheapestRouteQuery } from './find-cheapest-route.query';
import type {
  CheapestRoute,
  RouteGraphPort,
} from '../../ports/route-graph.port';

function buildRoute(flightId: string, totalPrice: number): CheapestRoute {
  return {
    legs: [
      {
        flightId,
        flightNumber: `UA${flightId}`,
        origin: 'JFK',
        destination: 'LAX',
        departureTime: new Date('2027-01-10T08:00:00.000Z'),
        arrivalTime: new Date('2027-01-10T14:00:00.000Z'),
        price: totalPrice,
      },
    ],
    totalPrice,
    stops: 0,
  };
}

describe('FindCheapestRouteHandler', () => {
  let routeGraph: {
    findCheapestRoutes: jest.Mock<RouteGraphPort['findCheapestRoutes']>;
    updateAvailability: jest.Mock<RouteGraphPort['updateAvailability']>;
  };
  let handler: FindCheapestRouteHandler;
  const query = new FindCheapestRouteQuery({
    origin: 'New York',
    destination: 'LAX',
    maxStops: 1,
  });

  beforeEach(() => {
    routeGraph = {
      findCheapestRoutes: jest.fn(),
      updateAvailability: jest.fn(),
    };
    handler = new FindCheapestRouteHandler(routeGraph);
  });

  it('asks the graph for at most 5 itineraries departing after now', async () => {
    routeGraph.findCheapestRoutes.mockResolvedValueOnce([]);
    const before = Date.now();

    await handler.execute(query);

    const [origin, destination, maxStops, limit, now] =
      routeGraph.findCheapestRoutes.mock.calls[0];
    expect([origin, destination, maxStops, limit]).toEqual([
      'New York',
      'LAX',
      1,
      5,
    ]);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('maps each itinerary and its legs, with ISO 8601 times', async () => {
    routeGraph.findCheapestRoutes.mockResolvedValueOnce([
      buildRoute('f1', 199.5),
    ]);

    const result = await handler.execute(query);

    expect(result).toEqual([
      {
        legs: [
          {
            flightId: 'f1',
            flightNumber: 'UAf1',
            origin: 'JFK',
            destination: 'LAX',
            departureTime: '2027-01-10T08:00:00.000Z',
            arrivalTime: '2027-01-10T14:00:00.000Z',
            price: 199.5,
          },
        ],
        totalPrice: 199.5,
        stops: 0,
      },
    ]);
  });

  it('returns at most 5 itineraries in the order the graph ranked them', async () => {
    const routes = [300, 100, 200, 400, 500, 600].map((price, index) =>
      buildRoute(`f${index}`, price),
    );
    routeGraph.findCheapestRoutes.mockResolvedValueOnce(routes);

    const result = await handler.execute(query);

    expect(result).toHaveLength(MAX_RANKED_ITINERARIES);
    expect(result.map((route) => route.legs[0].flightId)).toEqual([
      'f0',
      'f1',
      'f2',
      'f3',
      'f4',
    ]);
  });

  it('returns [] when no itinerary matches', async () => {
    routeGraph.findCheapestRoutes.mockResolvedValueOnce([]);

    await expect(handler.execute(query)).resolves.toEqual([]);
  });
});
