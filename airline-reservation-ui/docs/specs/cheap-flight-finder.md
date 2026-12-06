# Cheap flight finder: ui

Source: https://mariiakobzar.atlassian.net/wiki/spaces/airlineres/pages/196621/Cheap+flight+finder

## Acceptance criteria

1. The start page (`/`) shows a "Find cheap flights" link. [req 1]
2. Selecting the link opens the cheap-flights page at `/cheap-flights` in the same tab, without a full page reload. [req 2]
3. The cheap-flights page shows a link back to the start page, and selecting it opens `/`. [req 3]
4. Pressing the browser Back button on the cheap-flights page, after arriving from the start page, opens the start page, however many searches were run. [req 4]
5. The form has From (text, required), To (text, required) and Max stops (a choice of 0, 1 or 2, defaulting to 2). [req 5]
6. From and To accept any text, such as an IATA code, a city or a country, and are sent to be trimmed and otherwise unchanged. [req 6]
7. Submitting with From or To empty, after trimming, sends no request and shows "From is required." or "To is required." [req 7]
8. Submitting with From and To equal, ignoring letter case and surrounding spaces, sends no request and shows "Origin and destination must be different." [req 8]
9. The results list shows the itineraries in the order be returns them. [req 9, 11, 12]
10. Each itinerary shows its number of stops and its total price. [req 15]
11. Each leg shows its flight number, origin and destination IATA codes, departure time, arrival time and price. [req 16]
12. Every price is shown in US dollars with exactly two decimal places, for example "$249.00". [req 17]
13. After a search, the URL is `/cheap-flights?from=<From>&to=<To>&maxStops=<N>`, updated in place without a new history entry. [req 20, 4]
14. Opening a `/cheap-flights` URL with `from`, `to` and `maxStops` fills the form with those values and runs that search without further user action. [req 21]
15. Reloading the page after a search shows the same form values and runs the same search again. [req 22]
16. When be returns `[]`, the page shows "No itineraries found from <From> to <To> with up to <N> stops." [req 23]
17. When be returns `[]` and Max stops is 0 or 1, the message also says "Try allowing more stops." [req 24]
18. When the request fails, with a network error or a non-2xx status, the page shows an error message, and From, To and Max stops keep their values. [req 25]
19. After a failed search, submitting the form again sends a new request. [req 26]

## Contract changes

- **Depends on** `GET /flights/routes` (provider: be). The response changes from one itinerary or `null` to an array.
  - Query: `origin` (string, required), `destination` (string, required), `maxStops` (integer 0 to 2, default 2).
  - 200 response: `Itinerary[]`, at most 5, already ranked.
  - `Itinerary`: `{ legs: Leg[], totalPrice: number, stops: number }`.
  - `Leg`: `{ flightId: string, flightNumber: string, origin: string, destination: string, departureTime: string, arrivalTime: string, price: number }`. `origin` and `destination` are IATA codes. Times are ISO 8601 UTC. Prices are US dollars in major units.
  - 400: validation error, in the existing `ValidationPipe` format.
  - Provider side: `airline-reservation-be/docs/specs/cheap-flight-finder.md`.

## Files expected to change

- `src/App.tsx`, changed: choose the page from `window.location.pathname`, add the "Find cheap flights" link, navigate with `history.pushState`, and listen for `popstate`.
- `src/components/CheapFlights.tsx`, new: the form, validation, results, empty and error states, and syncing the URL with `history.replaceState`.
- `src/api.ts`, changed: the `Itinerary` and `RouteLeg` types, and `api.findCheapestRoutes(origin, destination, maxStops)` through `request()`.
- `src/format.ts`, changed: `formatUsd(amount)` formats major units as "$249.00", with the `en-US` locale fixed.
- `src/styles.css`, changed: styles for the page, the results list and the messages.

## Open questions

None.
