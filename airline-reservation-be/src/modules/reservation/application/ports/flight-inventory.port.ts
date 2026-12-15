export const FLIGHT_INVENTORY_PORT = Symbol('FlightInventoryPort');

export interface FlightSeatPrice {
  readonly seatNumber: string;
  readonly amountMinorUnits: number;
  readonly currency: string;
}

export interface FlightDetails {
  readonly flightNumber: string;
  readonly origin: string;
  readonly destination: string;
  readonly departureTime: string;
  readonly arrivalTime: string;
}

// Anti-Corruption Layer for everything the Reservation context needs from
// the Flight context.
export interface FlightInventoryPort {
  getSeatPrices(
    flightId: string,
    seatNumbers: string[],
  ): Promise<FlightSeatPrice[]>;

  // Throws FlightDetailsUnavailableException when the details can't be read,
  // including when the flight no longer exists.
  getFlightDetails(flightId: string): Promise<FlightDetails>;

  confirmSeats(flightId: string, holdId: string): Promise<void>;

  releaseSeats(flightId: string, holdId: string): Promise<void>;
}
