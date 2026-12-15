// Thin client for the Nest API. Shapes mirror the DTOs in
// src/modules/flight/** and src/modules/reservation/** of the service.

export type SeatStatus = 'AVAILABLE' | 'HELD' | 'OCCUPIED';

export interface AirportSummary {
  iata: string;
  name: string;
  city: string;
  country: string;
}

export interface FlightSearchResult {
  flightId: string;
  flightNumber: string;
  airlineName: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureTime: string;
  arrivalTime: string;
  startingPrice: number;
  totalAvailableSeats: number;
}

export interface Seat {
  seatNumber: string;
  status: SeatStatus;
  cabinClass: string;
  price: number;
}

export interface FlightSeatMap {
  flightId: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  seats: Seat[];
  totalSeats: number;
  availableSeats: number;
  heldSeats: number;
  occupiedSeats: number;
}

export interface HoldSeatsResponse {
  holdId: string;
  flightId: string;
  seatNumbers: string[];
  expiresAt: string;
}

export interface PassengerInfo {
  firstName: string;
  lastName: string;
  email: string;
  passportNumber?: string;
}

export interface CreateReservationResponse {
  reservationId: string;
  status: string;
  /** Minor currency units (e.g. cents). */
  totalPriceAmount: number;
  totalPriceCurrency: string;
  holdExpiresAt: string;
}

export interface ConfirmReservationResponse {
  reservationId: string;
  status: string;
  paymentId: string;
}

export interface SearchParams {
  origin?: string;
  destination?: string;
  date?: string;
  minSeats?: number;
  q?: string;
}

/** One flight of an itinerary from `GET /flights/routes`. */
export interface RouteLeg {
  flightId: string;
  flightNumber: string;
  /** IATA code. */
  origin: string;
  /** IATA code. */
  destination: string;
  /** ISO 8601 UTC. */
  departureTime: string;
  /** ISO 8601 UTC. */
  arrivalTime: string;
  /** Cheapest available seat price, US dollars in major units. */
  price: number;
}

export interface Itinerary {
  legs: RouteLeg[];
  /** Sum of the legs' prices, US dollars in major units. */
  totalPrice: number;
  stops: number;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export interface BookingFlight {
  flightNumber: string;
  /** IATA code. */
  origin: string;
  /** IATA code. */
  destination: string;
  /** ISO 8601 UTC. */
  departureTime: string;
  /** ISO 8601 UTC. */
  arrivalTime: string;
}

export interface BookingPassenger {
  firstName: string;
  lastName: string;
  seatNumber: string;
  /** Minor currency units (e.g. cents). */
  priceAmount: number;
  priceCurrency: string;
}

/** A booking from `POST /reservations/lookup`. */
export interface BookingDetails {
  reservationId: string;
  status: BookingStatus;
  /** ISO 8601 UTC; `null` unless the booking is waiting for payment. */
  paymentDeadline: string | null;
  /** Minor currency units (e.g. cents). */
  totalPriceAmount: number;
  totalPriceCurrency: string;
  flight: BookingFlight;
  /** In the order the seats were reserved. */
  passengers: BookingPassenger[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      const m = body?.message;
      if (m) message = Array.isArray(m) ? m.join('; ') : String(m);
    } catch {
      // non-JSON error body; keep the status text
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export const api = {
  searchFlights(params: SearchParams): Promise<FlightSearchResult[]> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request(`/flights?${qs.toString()}`);
  },

  /** Up to 5 itineraries, already ranked by the API. */
  findCheapestRoutes(
    origin: string,
    destination: string,
    maxStops: number,
  ): Promise<Itinerary[]> {
    const qs = new URLSearchParams({ origin, destination, maxStops: String(maxStops) });
    return request(`/flights/routes?${qs.toString()}`);
  },

  getSeatMap(flightId: string): Promise<FlightSeatMap> {
    return request(`/flights/${encodeURIComponent(flightId)}/seats`);
  },

  holdSeats(flightId: string, seatNumbers: string[]): Promise<HoldSeatsResponse> {
    return request(`/flights/${encodeURIComponent(flightId)}/holds`, {
      method: 'POST',
      body: JSON.stringify({ seatNumbers, holdId: crypto.randomUUID() }),
    });
  },

  releaseHold(flightId: string, holdId: string): Promise<void> {
    return request(
      `/flights/${encodeURIComponent(flightId)}/holds/${encodeURIComponent(holdId)}`,
      { method: 'DELETE' },
    );
  },

  createReservation(input: {
    flightId: string;
    holdId: string;
    seatAssignments: { seatNumber: string; passenger: PassengerInfo }[];
  }): Promise<CreateReservationResponse> {
    return request('/reservations', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  /** Sends both values in the body, so they never appear in a URL. */
  lookUpBooking(reservationId: string, email: string): Promise<BookingDetails> {
    return request('/reservations/lookup', {
      method: 'POST',
      body: JSON.stringify({ reservationId, email }),
    });
  },

  confirmReservation(
    reservationId: string,
    paymentMethodToken: string,
  ): Promise<ConfirmReservationResponse> {
    return request(`/reservations/${encodeURIComponent(reservationId)}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethodToken }),
    });
  },

  cancelReservation(reservationId: string, reason: string): Promise<void> {
    return request(`/reservations/${encodeURIComponent(reservationId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
