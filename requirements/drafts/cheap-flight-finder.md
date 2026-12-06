# Cheap flight finder

Status: draft · 2026-12-06

## Goal

Let a visitor go from the start page to a dedicated "cheap flights" page, search between two places, and see the cheapest itineraries that can actually be flown, each with its price.

## Users

Visitors to the airline reservation app. The app has no sign-in, so every visitor is anonymous and sees the same thing.

## Scope

- A link on the start page that opens the cheap-flights page, and a way back.
- A cheap-flights page with its own URL, holding a search form and a results list.
- Search by origin, destination and maximum number of stops.
- Results showing up to 5 itineraries, cheapest first, with prices per leg and in total.
- Empty, validation and error states for the search.

## Out of scope

- Booking from the cheap-flights page, including multi-leg booking.
- Searching by date or date range.
- Currencies other than USD.
- Changes to the existing flight search or booking flow on the start page.
- Sign-in, saved searches and price alerts.

## Acceptance criteria

Navigation

1. The start page shows a "Find cheap flights" link.
2. Selecting the link opens the cheap-flights page in the same browser tab, at its own URL.
3. The cheap-flights page shows a link back to the start page, and selecting it opens the start page.
4. Pressing the browser Back button on the cheap-flights page returns to the start page when the user arrived from the start page.

Search form

5. The form has three fields: From (required), To (required) and Max stops (a choice of 0, 1 or 2, defaulting to 2).
6. From and To each accept an airport IATA code, a city name or a country name, matched without regard to letter case.
7. Submitting with From or To empty does not run a search and shows a message naming the empty field.
8. Submitting with From and To equal, ignoring letter case and surrounding spaces, does not run a search and shows the message "Origin and destination must be different."

Results

9. A search returns at most 5 itineraries.
10. Each itinerary connects the searched origin to the searched destination, and its number of stops is no more than the chosen Max stops.
11. Itineraries are ordered by total price, lowest first.
12. Among itineraries with equal total price, the one with fewer stops comes first; if stops are also equal, the one whose first leg departs earlier comes first.
13. No itinerary is shown in which any leg has already departed at the time of the search.
14. No itinerary is shown in which any leg has zero available seats at the time of the search.
15. Each itinerary shows its number of stops and its total price.
16. Each leg of an itinerary shows its flight number, origin and destination IATA codes, departure time, arrival time and price.
17. Every price shown is in US dollars with exactly two decimal places, for example "$249.00".
18. An itinerary's total price equals the sum of its legs' prices.
19. Within an itinerary, each leg departs at least 45 minutes after the previous leg arrives.

URL state

20. After a search, the page URL contains the From, To and Max stops values used.
21. Opening a cheap-flights URL that contains From, To and Max stops fills the form with those values and shows the results of that search without further user action.
22. Reloading the page after a search shows the same form values and runs the same search again.

Empty and error states

23. When no itinerary matches, the page shows "No itineraries found from <From> to <To> with up to <N> stops."
24. When no itinerary matches and Max stops is 0 or 1, the message also suggests allowing more stops.
25. When the search fails, the page shows an error message, and the From, To and Max stops fields keep their entered values.
26. After a failed search, submitting the form again runs a new search.

## Services affected

- **ui**: the start page gains the link; the new cheap-flights page with form, results, URL state and empty and error states. This adds the first page-to-page navigation in the app.
- **be**: the cheapest-itinerary capability must change from returning one itinerary to returning up to 5 ranked options (criteria 9–12), and must leave out departed and sold-out legs (criteria 13–14). This changes an existing HTTP contract. `ui` is its only consumer, and `ui` doesn't call it yet.

## Dependencies

- The route data the cheapest-itinerary search reads must be populated. Today it is filled by a separate seeding step and is not updated when seats are held or booked, so criterion 14 depends on availability being current at search time.
- Flight prices are treated as US dollars (criterion 17). This matches how the reservation side already prices seats.

## Open questions

None.

## Decisions log

| # | Decision | Chosen | Alternatives considered |
|---|---|---|---|
| 1 | How the user reaches the page | Separate page with its own URL; Back and an in-page link return | View switch on the same URL; new browser tab |
| 2 | Number of results | Up to 5, cheapest first | Up to 10; only the single cheapest |
| 3 | Search inputs | From, To, Max stops (0–2, default 2); no date | Add an optional date; From and To only |
| 4 | Action on a result | View only | Book direct flights only; book any itinerary |
| 5 | Unflyable itineraries | Exclude if any leg has departed or has no available seats | Exclude departed only; show everything |
| 6 | Price format | USD, two decimals | Plain number |
| 7 | Search in URL | Yes: reload, Back and bookmarks repeat the search | No |
| 8 | Ties on total price | Fewer stops, then earlier first departure | Earlier departure only; no rule |
| 9 | No results | Message naming From, To and stops, with a hint to allow more stops when N < 2 | Plain message |
| 10 | Same origin and destination | Block the search with a message | Run it and return nothing |
| 11 | Search failure | Error message; keep the entered values | Full error page |
