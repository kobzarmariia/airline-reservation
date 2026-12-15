# Booking lookup: ui

Source: requirements/drafts/booking-lookup.md

## Acceptance criteria

1. The start page (`/`) shows a "My booking" link next to "Find cheap flights". [req 1]
2. Selecting the link opens the booking lookup page at `/my-booking` in the same tab, without a full page reload. [req 2]
3. The booking lookup page shows the "← Back to start" link, and selecting it opens `/`. [req 3]
4. Pressing the browser Back button on the booking lookup page, after arriving from the start page, opens the start page, however many lookups were run. [req 4]
5. The form has the text fields "Reservation ID" and "Email", both required, and a "Find booking" button. [req 5]
6. Submitting with a field empty after trimming sends no request and shows "Reservation ID is required.", "Email is required." or both. [req 6]
7. A submit sends `POST /reservations/lookup` with the trimmed values in the JSON body. Neither value appears in the request URL or in the page URL. [req 7, 8, 9]
8. A found booking shows its full reservation ID, its status as "Pending", "Confirmed", "Cancelled" or "Expired", and its total price with the currency, for example "$498.00". [req 10, 13]
9. A found booking shows the flight number, origin and destination IATA codes, and departure and arrival times, whether or not the flight has departed. [req 11, 16]
10. A found booking lists its passengers in the order be returns them, each with first name, last name, seat number and seat price with the currency. [req 12]
11. A booking shows "Pay by <date and time>" when `paymentDeadline` isn't `null`, and no deadline otherwise. [req 14]
12. When the deadline passes while a Pending booking is on the page, the status changes to "Expired" and the deadline disappears, without a new lookup. [req 15]
13. The `BookingDetails` type and the page hold no email, passport number or payment ID of a booking. The Email field the traveller typed in stays. [req 17]
14. The booking has no buttons or links that pay for, change or cancel it. [req 18]
15. A 404 response shows "No booking found. Check the reservation ID and email." [req 19]
16. Any other failure, with a network error or another non-2xx status, shows "Lookup failed: " followed by the error's message. [req 21]
17. After a 404 or any other failure, both fields keep their values, and submitting again sends a new request. [req 22]
18. Sending a lookup removes the previous booking or message at once, before the response arrives. [req 23]
19. The payment step of the booking flow shows the full reservation ID. [req 24]

## Contract changes

- **Depends on** `POST /reservations/lookup` (provider: be). New route, not breaking.
  - Input, JSON body: `reservationId` (string, required), `email` (string, required). No defaults.
  - 200 response, `BookingDetails`: `{ reservationId: string, status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED", paymentDeadline: string | null, totalPriceAmount: number, totalPriceCurrency: string, flight: BookingFlight, passengers: BookingPassenger[] }`.
  - `BookingFlight`: `{ flightNumber: string, origin: string, destination: string, departureTime: string, arrivalTime: string }`. `origin` and `destination` are IATA codes.
  - `BookingPassenger`: `{ firstName: string, lastName: string, seatNumber: string, priceAmount: number, priceCurrency: string }`, in the order the seats were reserved.
  - Amounts are integers in minor units (49800 is 498.00). Currencies are ISO 4217 codes. Times are ISO 8601 UTC.
  - Errors: 400 for a missing, non-string or blank field, in the existing `ValidationPipe` format. 404 when nothing matches, and 500 when the flight's details can't be read, both in the existing reservation error format.
  - Other side: `airline-reservation-be/docs/specs/booking-lookup.md`.

## Files expected to change

- `src/App.tsx`, changed: the `/my-booking` page and its link on the start page.
- `src/App.test.tsx`, new: opening the page, the link back and the browser's Back button.
- `src/components/BookingLookup.tsx`, new: the form, validation, booking, not-found and error states.
- `src/components/BookingLookup.test.tsx`, new: criteria 5, 6 and 8 to 18.
- `src/components/FlightBooking.tsx`, changed: show the full reservation ID at the payment step.
- `src/components/FlightBooking.test.tsx`, new: the full ID at the payment step.
- `src/api.ts`, changed: the `BookingDetails` types and `api.lookUpBooking(reservationId, email)` through `request()`.
- `src/api.test.ts`, new: the lookup's method, URL and body.
- `src/styles.css`, changed: styles for the booking details.
- `README.md`, changed: add the lookup to the feature list.

## Open questions

None.
