# Cheap flight finder: be

Source: https://mariiakobzar.atlassian.net/wiki/spaces/airlineres/pages/196621/Cheap+flight+finder

## Acceptance criteria

1. `GET /flights/routes?origin=&destination=&maxStops=` returns 200 with an array of 0 to 5 itineraries. [req 9]
2. `origin` and `destination` each match an airport by IATA code, city or country, ignoring letter case. [req 6]
3. Every returned itinerary starts at an airport matching `origin`, ends at one matching `destination`, and has `stops` no greater than `maxStops`. [req 10]
4. `stops` equals the number of legs minus 1. [req 10]
5. Itineraries are ordered by `totalPrice` ascending. [req 11]
6. Itineraries with equal `totalPrice` are ordered by `stops` ascending, then by the first leg's `departureTime` ascending. [req 12]
7. No returned leg has a `departureTime` earlier than or equal to the time of the request. [req 13]
8. No returned leg is on a flight with zero available seats, where a held or occupied seat is not available. [req 14]
9. Within 5 seconds after a `SeatsHeld`, `SeatsReleased` or `SeatsConfirmed` event, the flight's node in the route graph shows its new available seat count and its cheapest available seat price. [req 14]
10. Each leg's `price` is the cheapest available seat price on that flight, in US dollars, in major units. [req 16, 17]
11. `totalPrice` equals the sum of the legs' `price` values, rounded to 2 decimal places. [req 18]
12. Each leg after the first departs at least 45 minutes after the previous leg arrives. [req 19]
13. When no itinerary matches, the response is 200 with `[]`. [req 23]
14. A missing or empty `origin` or `destination`, or a `maxStops` outside 0 to 2, returns 400. [req 5, 7]

## Contract changes

- **Provides** `GET /flights/routes` (consumer: ui, which doesn't call it yet). Breaking change: the response changes from one itinerary or `null` to an array.
  - Query: `origin` (string, required), `destination` (string, required), `maxStops` (integer 0 to 2, default 2).
  - 200 response: `Itinerary[]`, at most 5, in the order of criteria 5 and 6.
  - `Itinerary`: `{ legs: Leg[], totalPrice: number, stops: number }`.
  - `Leg`: `{ flightId: string, flightNumber: string, origin: string, destination: string, departureTime: string, arrivalTime: string, price: number }`. `origin` and `destination` are IATA codes. Times are ISO 8601 UTC. Prices are US dollars in major units.
  - 400: validation error, in the existing `ValidationPipe` format.
  - Consumer side: `airline-reservation-ui/docs/specs/cheap-flight-finder.md`.

## Files expected to change

- `src/modules/flight/application/ports/route-graph.port.ts`, changed: return up to a limit of ranked itineraries instead of one, and add a method to update a flight's available seat count and price.
- `src/modules/flight/infrastructure/graph/neo4j-route-graph.adapter.ts`, changed: skip departed and sold-out legs, order by total price, stops and first departure, limit to 5; write availability updates.
- `src/modules/flight/application/queries/find-cheapest-route/find-cheapest-route.handler.ts`, changed: return an array of `CheapestRouteDto`.
- `src/modules/flight/application/queries/find-cheapest-route/find-cheapest-route.handler.spec.ts`, new: mapping, the limit of 5, order kept, and `[]` when none.
- `src/modules/flight/infrastructure/http/flight.controller.ts`, changed: response type and Swagger docs for the array.
- `src/modules/flight/infrastructure/graph/sync-route-graph.listener.ts`, new: on `SeatsHeld`, `SeatsReleased` and `SeatsConfirmed`, recompute the flight's available seat count and cheapest available seat price and write them to the graph, following `SyncSearchIndexListener`.
- `src/modules/flight/infrastructure/graph/sync-route-graph.listener.spec.ts`, new: the values written for each event, and nothing written for an unknown flight.
- `src/modules/flight/flight.module.ts`, changed: register the listener.
- `prisma/seed-neo4j.ts`, changed: seed `availableSeats` and the cheapest available seat price on each `Flight` node.

## Open questions

1. The graph is updated by a listener after each seat change, so a search a moment after a hold can still include that seat. Is criterion 9's limit of 5 seconds acceptable? Decides: product owner. Answer: Yes
