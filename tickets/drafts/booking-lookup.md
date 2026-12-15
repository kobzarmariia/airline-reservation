# Booking lookup: tickets (draft)

## Story: Booking lookup

As a traveller, I want to look up my booking with its reservation ID and my email, so that I can check its details after leaving the booking page.

- Requirements: requirements/drafts/booking-lookup.md
- Covers requirement criteria: 1–24

## Task 1: [be] Add POST /reservations/lookup to find a booking by reservation ID and passenger email (LOCAL-1)

- Spec: `airline-reservation-be/docs/specs/booking-lookup.md`
- Acceptance criteria: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15
- Depends on: none
- Contract: provides `POST /reservations/lookup` (new route; the only consumer is Task 2).

## Task 2: [ui] Add the booking lookup page and show the full reservation ID at payment (LOCAL-2)

- Spec: `airline-reservation-ui/docs/specs/booking-lookup.md`
- Acceptance criteria: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19
- Depends on: Task 1 (`POST /reservations/lookup` returning `BookingDetails`)
