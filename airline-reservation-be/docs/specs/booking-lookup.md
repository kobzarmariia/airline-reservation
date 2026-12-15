# Booking lookup: be

Source: requirements/drafts/booking-lookup.md

## Acceptance criteria

1. `POST /reservations/lookup` with a `reservationId` and an `email` that belongs to any passenger on that reservation returns 200 with a `BookingDetails`. [req 7]
2. Both values are read from the request body only, never from the path or query string. [req 9]
3. `reservationId` and `email` are matched after trimming surrounding spaces and ignoring letter case. [req 8]
4. A `reservationId` or `email` that is missing, not a string, or blank after trimming returns 400. [req 6]
5. The response is 404 in each of these cases: no reservation has the ID, the ID isn't a UUID v4, or no passenger on the reservation has the email. The email's format isn't checked separately, so a malformed email is also a 404. [req 19]
6. In every case of criterion 5 the body has the same `statusCode`, `error`, `message` and `path`, with `message` "No booking found for this reservation ID and email.", and contains neither submitted value. [req 20]
7. A reservation with status `PENDING`, `CONFIRMED`, `CANCELLED` or `EXPIRED` can be looked up. [req 13]
8. A reservation stored as `PENDING` is returned as `EXPIRED` when the current time is later than its `holdExpiresAt`, even before the expiry job has run. Looking it up doesn't change what is stored. [req 15]
9. `paymentDeadline` is the reservation's `holdExpiresAt` when the returned status is `PENDING`, and `null` for every other status. [req 14]
10. The response holds the reservation ID, status, and the total price in minor units with its currency. [req 10]
11. The response holds the flight's number, origin and destination IATA codes, and departure and arrival times. [req 11]
12. `passengers` has one entry per seat assignment, in stored order, with first name, last name, seat number, and the seat price stored on the reservation in minor units with its currency. [req 12]
13. The response contains no passenger email, passport number, payment ID, hold ID or cancellation reason. [req 17]
14. A reservation whose flight has departed is returned like any other. [req 16]
15. When the ID and email match but the flight no longer exists, the response is 500 with `error` "FlightDetailsUnavailableException", not 404. [req 21]

## Contract changes

- **Provides** `POST /reservations/lookup` (consumer: ui). New route, not breaking.
  - Input, JSON body: `reservationId` (string, required), `email` (string, required). No defaults.
  - 200 response, `BookingDetails`: `{ reservationId: string, status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED", paymentDeadline: string | null, totalPriceAmount: number, totalPriceCurrency: string, flight: BookingFlight, passengers: BookingPassenger[] }`.
  - `BookingFlight`: `{ flightNumber: string, origin: string, destination: string, departureTime: string, arrivalTime: string }`. `origin` and `destination` are IATA codes.
  - `BookingPassenger`: `{ firstName: string, lastName: string, seatNumber: string, priceAmount: number, priceCurrency: string }`, in the order the seats were reserved.
  - Amounts are integers in minor units (49800 is 498.00). Currencies are ISO 4217 codes. Times are ISO 8601 UTC.
  - Errors: 400 for a missing, non-string or blank field, in the existing `ValidationPipe` format. 404 when nothing matches, and 500 when the flight's details can't be read, both in the existing reservation error format.
  - Other side: `airline-reservation-ui/docs/specs/booking-lookup.md`.

## Files expected to change

- `src/modules/flight/application/queries/get-flight-details/get-flight-details.query.ts`, new: the query, by flight ID.
- `src/modules/flight/application/queries/get-flight-details/flight-details.dto.ts`, new: flight number, route and times.
- `src/modules/flight/application/queries/get-flight-details/get-flight-details.handler.ts`, new: reads the flight from Mongo, or throws `FlightNotFoundException`.
- `src/modules/flight/application/queries/get-flight-details/get-flight-details.handler.spec.ts`, new: mapping, a departed flight, and an unknown flight.
- `src/modules/flight/flight.module.ts`, changed: register the handler.
- `src/modules/reservation/application/ports/flight-inventory.port.ts`, changed: add `getFlightDetails(flightId)` and its result type.
- `src/modules/reservation/infrastructure/acl/cqrs-flight-inventory.adapter.ts`, changed: implement it with the new query, and turn a failure into `FlightDetailsUnavailableException`.
- `src/modules/reservation/infrastructure/acl/cqrs-flight-inventory.adapter.spec.ts`, changed: success and failure.
- `src/modules/reservation/application/exceptions/flight-details-unavailable.exception.ts`, new.
- `src/modules/reservation/application/exceptions/booking-not-found.exception.ts`, new: the fixed message of criterion 6.
- `src/modules/reservation/domain/models/reservation.aggregate.ts`, changed: the status at a given time (criterion 8), and whether an email belongs to a passenger.
- `src/modules/reservation/domain/models/reservation.aggregate.spec.ts`, new: those two methods, including the exact deadline.
- `src/modules/reservation/application/queries/look-up-reservation/look-up-reservation.query.ts`, new.
- `src/modules/reservation/application/queries/look-up-reservation/booking-details.dto.ts`, new: the response shapes, with Swagger docs.
- `src/modules/reservation/application/queries/look-up-reservation/look-up-reservation.handler.ts`, new: find, match the email, read the flight, map.
- `src/modules/reservation/application/queries/look-up-reservation/look-up-reservation.handler.spec.ts`, new: criteria 1, 3 and 5 to 15 at handler level.
- `src/modules/reservation/infrastructure/http/dtos/look-up-reservation-request.dto.ts`, new: trims and validates both fields.
- `src/modules/reservation/infrastructure/http/controllers/reservation.controller.ts`, changed: the route and its Swagger docs, through `QueryBus`.
- `src/modules/reservation/infrastructure/http/controllers/reservation.controller.spec.ts`, new: the route over HTTP with the real `ValidationPipe` and exception filter, covering statuses and bodies.
- `src/modules/reservation/infrastructure/http/filters/reservation-exception.filter.ts`, changed: map the two new exceptions to 404 and 500.
- `src/modules/reservation/reservation.module.ts`, changed: register the handler.

## Open questions

None.
