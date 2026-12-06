# be

The airline reservation HTTP API: flight search, seat holds, reservations and (mock) payment. Its only caller is `ui`. It is a pet project for practising DDD and CQRS, so keep the boundaries strict even where a shortcut would work.

## Stack

- NestJS 11 on TypeScript 5.7 (`strictNullChecks` on, `noImplicitAny` off), Node 20+.
- `@nestjs/cqrs` for command and query buses, `@nestjs/event-emitter` for domain events, `@nestjs/schedule` for cron workers.
- Prisma 6 on MongoDB. The connector needs a replica set, even locally.
- Read models: Elasticsearch 9 (flight search), Neo4j 5 (route graph, cheapest route), Redis via ioredis (cache-aside for the seat map and search). Mongo is the system of record for all of them.
- class-validator and class-transformer behind a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`); Swagger at `/api/docs`.
- Prettier: single quotes, trailing commas.

## Architecture

A modular monolith with two bounded contexts in `src/modules/`: `flight` (schedules, seat inventory, prices, seat holds) and `reservation` (bookings, price snapshots, payment, expiry). Each uses the same hexagonal layering:

- `domain/`: aggregates (`models/`), value objects (`value-objects/*.vo.ts`), domain events, exceptions, policies, and repository interfaces. No Nest or Prisma imports.
- `application/`: one folder per use case under `commands/<name>/` or `queries/<name>/`, plus `ports/` for anything outside the context, and `sagas/` in reservation.
- `infrastructure/`: `http/` (controller, request/response DTOs, exception filter), persistence (Prisma repository and mapper), adapters for ports, listeners, and cron workers.
- `src/modules/shared/infrastructure/`: client modules for Prisma, Elasticsearch, Neo4j and Redis.

Reservation reaches Flight only through `FlightInventoryPort`. Its adapter, `reservation/infrastructure/acl/cqrs-flight-inventory.adapter.ts`, is the one class allowed to import from the flight module, and it dispatches over `CommandBus` / `QueryBus`. Never use the other context's repository. Confirm-and-pay runs as `ConfirmReservationSaga` with a compensation stack.

## Conventions

- A use case is a folder holding `<name>.command.ts` (or `.query.ts`), `<name>.handler.ts`, `<name>.result.ts` (or a `.dto.ts` for queries) and `<name>.handler.spec.ts`. Copy `flight/application/commands/hold-seats/`.
- Ports are symbol tokens (for example `FLIGHT_REPOSITORY_PORT`), bound with `provide`/`useClass` in the context's module and injected with `@Inject(TOKEN)`.
- Handlers load the aggregate, call the domain method, save, then emit `flight.pullDomainEvents()` with `eventEmitter.emit(event.constructor.name, event)`. Emit only after the save succeeds. Listeners subscribe by class name, e.g. `@OnEvent('SeatsHeld')`; renaming an event class breaks them silently.
- Domain rules throw named domain exceptions, never Nest HTTP exceptions. Each context maps its exceptions to status codes in its own filter (`infrastructure/http/filters/`). A new exception needs adding to both the `@Catch(...)` list and the status map.
- Aggregates use optimistic concurrency (a version field); a stale save throws `ConcurrencyConflictException`, mapped to 409.
- Money in the reservation context is integer minor units (`Money` value object). See Gotchas for flight prices.

## Testing

- Unit specs only: `npm test` (Jest, `*.spec.ts` next to the code, `rootDir: src`). New behaviour needs a colocated spec at the level it lives: aggregate, handler, adapter or worker.
- Handler specs use hand-written in-memory repository fakes and a mocked `EventEmitter2`. Copy the pattern from `hold-seats.handler.spec.ts`.
- Unit tests need no running services. Redis warnings in the output are expected.
- Running the app needs `docker compose up -d` (Mongo replica set, Elasticsearch, Neo4j, Redis), then `npx prisma generate`, `npm run db:seed`, `npm run search:seed`, and `npm run graph:seed:neo4j` for routes.

## Gotchas

- `npm run test:e2e` fails: `test/app.e2e-spec.ts` is untouched Nest boilerplate that expects `GET /` to return "Hello World!". Don't treat its failure as a regression, and don't rely on it.
- Prices use two units. Flight seat prices are a `Float` in major units (`SeatModel.price`, and the seat map and search DTOs). Reservation `Money` is integer minor units. The conversion, including a hardcoded `USD`, happens only in `CqrsFlightInventoryAdapter`. Keep it there.
- Run `npx prisma generate` after editing `prisma/schema.prisma`, or the client types are stale.
- `db:seed` writes Mongo only. The Elasticsearch index (`search:seed`) and the Neo4j graph (`graph:seed:neo4j`) are rebuilt separately. Search stays in sync with seat changes through `SyncSearchIndexListener`, but the route graph does not.
- The API does not enable CORS. `ui` reaches it through the Vite dev proxy.
- README.md links to `docs/ARCHITECTURE.md` and `docs/ubiquitous-language.md`, which do not exist. Domain terms go in the repo-root `GLOSSARY.md` and decisions in `docs/adr/`, as the project rules say.
- `dist/` is build output; leave it alone.
