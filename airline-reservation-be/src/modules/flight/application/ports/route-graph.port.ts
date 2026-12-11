export const ROUTE_GRAPH_PORT = Symbol('RouteGraphPort');

export interface RouteLeg {
  readonly flightId: string;
  readonly flightNumber: string;
  readonly origin: string;
  readonly destination: string;
  readonly departureTime: Date;
  readonly arrivalTime: Date;
  readonly price: number;
}

export interface CheapestRoute {
  readonly legs: RouteLeg[];
  readonly totalPrice: number;
  readonly stops: number;
}

// Port for the Neo4j-backed route graph read model. Origin and destination
// are matched against an Airport's IATA code, city, or country
// (case-insensitively), so "JFK", "New York", and "United States" all
// resolve to a set of candidate airports rather than a single exact match.
export interface RouteGraphPort {
  // Up to `limit` itineraries, ordered by total price, then stops, then the
  // first leg's departure time. Legs departing at or before `now`, and legs
  // on flights with no available seats, are skipped.
  findCheapestRoutes(
    origin: string,
    destination: string,
    maxStops: number,
    limit: number,
    now: Date,
  ): Promise<CheapestRoute[]>;

  // Writes a flight's available seat count and its cheapest available seat
  // price (null when sold out) to the graph.
  updateAvailability(
    flightId: string,
    availableSeats: number,
    cheapestPrice: number | null,
  ): Promise<void>;
}
