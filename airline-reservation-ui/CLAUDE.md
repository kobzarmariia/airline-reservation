# ui

A React single-page app for searching flights, viewing a flight's seat map, holding seats, reserving and paying. It talks only to `be`.

## Stack

- React 19, Vite 7, TypeScript in `strict` mode (`moduleResolution: bundler`).
- No router, state library, data-fetching library or CSS framework: React state, `fetch`, and one `src/styles.css`. Ask before adding any of these.

## Architecture

- `src/api.ts`: every HTTP call (the `api` object), the shared `request()` helper, `ApiError`, and the TypeScript types of every request and response.
- `src/components/`: one component per file, named exports (`FlightSearch`, `FlightBooking`, `SeatMap`).
- `src/format.ts`: date, money and countdown formatting.
- `src/App.tsx`: top-level layout; holds the selected flight.

## Conventions

- Every backend call goes through `request()` in `api.ts` with paths relative to `/api`. Don't call `fetch` from components.
- The types in `api.ts` are hand-written copies of `be`'s DTOs. When a `be` route or DTO changes, update the matching type and call here in the same task, and check against Swagger at `http://localhost:3000/api/docs`.
- Booking progress is the `Step` discriminated union in `FlightBooking.tsx` (`select` → `held` → `reserved` → `confirmed`). Extend the union rather than adding loose boolean flags.
- Async actions in `FlightBooking` go through its `run()` helper, which handles `busy` and the error message.
- Money: seat prices (`Seat.price`, `startingPrice`) are major units, shown as plain numbers. Reservation totals (`totalPriceAmount`) are minor units: format them with `formatMinor`.

## Testing

- `npm test` (Vitest, jsdom, Testing Library). New behaviour needs a `*.test.ts` or `*.test.tsx` next to the code. Tests need no running services.
- Component tests drive the page as a user would: find elements by role or label, act with `user-event`, and stub the backend with `vi.spyOn(api, '<method>')`. Copy `src/components/FlightSearch.test.tsx`.
- Vitest globals are off: import `describe`, `it`, `expect` and `vi` from `vitest`.
- Before reporting done, `npm test` and `npm run build` must pass. The build type-checks the tests too.
- Then check the flow by hand: run `be` first (in `airline-reservation-be/`: `docker compose up -d`, `npm run start:dev`), then `npm run dev` here and open http://localhost:5173.

## Gotchas

- The Vite dev server proxies `/api/*` to `http://localhost:3000` and strips the prefix, because `be` has no CORS. Set `API_URL` to point elsewhere. `vite preview` and production builds have no proxy.
- The mock payment gateway accepts any token except `tok_fail`, which is declined.
- The seat map polls every 10 s only while seats are being selected.
- `dist/` and `*.tsbuildinfo` are build output.
