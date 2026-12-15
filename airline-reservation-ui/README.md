# Airline Reservation UI

A small React + Vite front end for the Nest API in [`../airline-reservation-be`](../airline-reservation-be). It lets you:

1. Search flights (`GET /flights`)
2. View a flight's live seat map (`GET /flights/:id/seats`): available, held, and occupied seats, grouped by cabin
3. Select seats and hold them (`POST /flights/:id/holds`), with a countdown to hold expiry, or release them (`DELETE /flights/:id/holds/:holdId`)
4. Enter passenger details and create a reservation (`POST /reservations`)
5. Pay and confirm (`POST /reservations/:id/confirm`), or cancel (`POST /reservations/:id/cancel`)
6. Look up a booking with its reservation ID and a passenger's email on `/my-booking` (`POST /reservations/lookup`)

## Run

Start the API first (from `airline-reservation-be/`: `docker compose up -d`, then `npm run start:dev`), then:

```bash
cd airline-reservation-ui
npm install
npm run dev
```

Open http://localhost:5173.

The API doesn't enable CORS, so the Vite dev server proxies `/api/*` to `http://localhost:3000`.
To point it somewhere else, set `API_URL`, for example `API_URL=http://localhost:4000 npm run dev`.

The mock payment gateway accepts any token except `tok_fail`, which is declined.
