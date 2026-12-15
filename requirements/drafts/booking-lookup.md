# Booking lookup

Status: draft · 2026-12-15

## Goal

Let a traveller find a booking they made earlier and see its flight, seats, passengers, price and status. Today those details are gone as soon as the booking page is closed.

## Users

Travellers named as a passenger on a booking. The app has no sign-in, so a traveller proves they belong to a booking by giving its reservation ID and the email of one of its passengers.

## Scope

- A link on the start page that opens the booking lookup page, and a way back.
- A booking lookup page with its own URL, holding a form for the reservation ID and email.
- Showing the matching booking, whatever its status.
- Validation, not-found and error states for the lookup.
- Showing the full reservation ID at the payment step, so an unpaid booking can be looked up later.

## Out of scope

- Paying for, changing or cancelling a booking from the lookup page, and refunds.
- Finding a booking without its reservation ID, or listing every booking for an email.
- Showing passengers' emails or passport numbers, or the payment ID.
- Links that open a specific booking.
- Limiting repeated lookup attempts.
- Sign-in, and sending the reservation ID by email.

## Acceptance criteria

Navigation

1. The start page shows a "My booking" link.
2. Selecting the link opens the booking lookup page in the same browser tab, at its own URL.
3. The booking lookup page shows a link back to the start page, and selecting it opens the start page.
4. Pressing the browser Back button on the booking lookup page returns to the start page when the traveller arrived from the start page.

Lookup form

5. The form has two required fields: Reservation ID and Email.
6. Submitting with either field empty or holding only spaces does not run a lookup and shows a message naming each empty field.
7. A lookup finds a booking when the reservation ID matches and the email belongs to any passenger on that booking.
8. Letter case and surrounding spaces are ignored in both fields.
9. The reservation ID and email never appear in a URL, neither the page's nor that of the request sent to the service.

Booking shown

10. The booking shows its full reservation ID, its status and its total price with the currency.
11. The booking shows the flight number, the origin and destination airport codes, and the departure and arrival times.
12. The booking lists every passenger with their first name, last name, seat number and seat price with the currency.
13. The status is one of Pending, Confirmed, Cancelled or Expired, and a booking in any of them can be found.
14. A Pending booking shows its payment deadline. A booking in any other status does not.
15. An unpaid booking whose payment deadline has passed is shown as Expired from that moment, unless it was cancelled.
16. A booking on a flight that has already departed can still be found.
17. Neither the page nor the service's response contains any passenger's email or passport number, or the payment ID.
18. The page offers no action that changes the booking.

Not found and errors

19. When the reservation ID doesn't exist, isn't in the right format, or doesn't go with the email, the page shows "No booking found. Check the reservation ID and email." in every case.
20. The service's response is the same in all the cases of criterion 19, so it doesn't reveal whether a reservation ID exists.
21. When the lookup fails for any other reason, the page shows an error message that differs from the one in criterion 19.
22. After a lookup that finds nothing or fails, both fields keep their entered values, and submitting again runs a new lookup.
23. Starting a new lookup removes the previous booking or message from the page.

Payment step

24. The payment step of the booking flow shows the full reservation ID instead of its first 8 characters.

## Services affected

- **be**: a new capability to look up a booking by reservation ID and passenger email, with its flight details (criteria 7–17, 19, 20). This adds an HTTP contract, with `ui` as its only consumer. No existing contract changes.
- **ui**: the start page gains the link; the new booking lookup page with its form, result, not-found and error states (criteria 1–23); the payment step shows the full reservation ID (criterion 24).

## Dependencies

- The flight of a booking must still be stored for its details to be shown (criteria 11 and 16). The app never deletes flights, but re-running the development database seed does. A booking whose flight is gone gets the error in criterion 21.

## Open questions

None.

## Decisions log

| # | Decision | Chosen | Alternatives considered |
|---|---|---|---|
| 1 | Where the lookup lives | Its own page and URL, linked from the start page | A panel on the start page |
| 2 | Whose email works | Any passenger on the booking, ignoring letter case | Only the first passenger's |
| 3 | Passenger details shown | Every passenger's name, seat and seat price; no emails or passport numbers | Everything; only the matching passenger |
| 4 | Flight and booking details shown | Flight number, airport codes, departure and arrival times, status and total price; no payment ID | Include the payment ID |
| 5 | Bookings that can be found | All statuses; Pending shows its deadline and counts as Expired once that passes | Only Confirmed |
| 6 | Wrong ID or email | One message for every case | Say which one is wrong |
| 7 | Actions on the page | View only | Pay or cancel from the page |
| 8 | ID and email in the URL | Neither; reloading clears the result | ID only; both |
| 9 | Reservation ID at the payment step | Show it in full | Keep the first 8 characters |
| 10 | Limit on repeated attempts | None in this feature | Limit attempts per visitor |
