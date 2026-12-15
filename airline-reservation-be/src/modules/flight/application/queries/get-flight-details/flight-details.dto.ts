export interface FlightDetailsDto {
  readonly flightNumber: string;
  // IATA codes.
  readonly origin: string;
  readonly destination: string;
  // ISO 8601 UTC timestamps.
  readonly departureTime: string;
  readonly arrivalTime: string;
}
