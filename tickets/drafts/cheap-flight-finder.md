# Cheap flight finder: tickets (draft)

## Story: Cheap flight finder (KAN-1)

As a traveller, I want to find the cheapest itineraries between two places with a limit on stops, so that I can pick the lowest-priced trip that suits me.

- Requirements: https://mariiakobzar.atlassian.net/wiki/spaces/airlineres/pages/196621/Cheap+flight+finder
- Covers requirement criteria: 1–26

## Task 1: [be] Return up to 5 ranked itineraries from GET /flights/routes and keep the route graph's availability in sync (KAN-2)

- Spec: `airline-reservation-be/docs/specs/cheap-flight-finder.md`
- Acceptance criteria: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14
- Depends on: none
- Contract: provides `GET /flights/routes`. The response changes from one itinerary or `null` to an array (breaking change; the only consumer is Task 2).

## Task 2: [ui] Add the cheap-flights page with search form, ranked results and shareable URL (KAN-3)

- Spec: `airline-reservation-ui/docs/specs/cheap-flight-finder.md`
- Acceptance criteria: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19
- Depends on: Task 1 (`GET /flights/routes` returning `Itinerary[]`)
