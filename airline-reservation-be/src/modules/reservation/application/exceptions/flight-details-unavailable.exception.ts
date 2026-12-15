export class FlightDetailsUnavailableException extends Error {
  constructor(
    public readonly flightId: string,
    public readonly cause: unknown,
  ) {
    super(`Details of flight "${flightId}" are unavailable.`);
    this.name = 'FlightDetailsUnavailableException';
  }
}
