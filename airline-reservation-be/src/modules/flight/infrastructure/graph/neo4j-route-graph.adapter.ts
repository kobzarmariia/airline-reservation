import { Injectable } from '@nestjs/common';
import neo4j from 'neo4j-driver';
import { Neo4jService } from '../../../shared/infrastructure/neo4j/neo4j.service';
import {
  CheapestRoute,
  RouteGraphPort,
  RouteLeg,
} from '../../application/ports/route-graph.port';

const MIN_LAYOVER_MINUTES = 45;

// origin/destination are matched by IATA/city/country case-insensitively
// (see RouteGraphPort), so the condition is shared across every branch
// below rather than a single exact-property match in the MATCH clause.
const AIRPORT_CONDITION = (variable: string, parameter: string) =>
  `(toLower(${variable}.iata) = toLower($${parameter}) OR toLower(${variable}.city) = toLower($${parameter}) OR toLower(${variable}.country) = toLower($${parameter}))`;

// A leg is bookable only if it departs after the request time and still has
// an available seat (kept in sync by SyncRouteGraphListener).
const BOOKABLE = (flightVar: string) =>
  `${flightVar}.departureTime > datetime($now) AND ${flightVar}.availableSeats > 0`;

const LEG = (flightVar: string, originVar: string, destinationVar: string) =>
  `{flightId: ${flightVar}.flightId, flightNumber: ${flightVar}.flightNumber, departureTime: ${flightVar}.departureTime, arrivalTime: ${flightVar}.arrivalTime, price: ${flightVar}.price, origin: ${originVar}.iata, destination: ${destinationVar}.iata}`;

const DIRECT_BRANCH = `
MATCH (o:Airport)-[:DEPARTURE]->(f1:Flight)-[:ARRIVAL]->(d:Airport)
WHERE ${AIRPORT_CONDITION('o', 'origin')} AND ${AIRPORT_CONDITION('d', 'destination')}
  AND ${BOOKABLE('f1')}
RETURN [${LEG('f1', 'o', 'd')}] AS legs, round(f1.price, 2) AS totalPrice, 0 AS stops, f1.departureTime AS firstDeparture`;

const ONE_STOP_BRANCH = `
MATCH (o:Airport)-[:DEPARTURE]->(f1:Flight)-[:ARRIVAL]->(mid:Airport)-[:DEPARTURE]->(f2:Flight)-[:ARRIVAL]->(d:Airport)
WHERE ${AIRPORT_CONDITION('o', 'origin')} AND ${AIRPORT_CONDITION('d', 'destination')}
  AND ${BOOKABLE('f1')} AND ${BOOKABLE('f2')}
  AND f2.departureTime >= f1.arrivalTime + duration({minutes: ${MIN_LAYOVER_MINUTES}})
RETURN [${LEG('f1', 'o', 'mid')}, ${LEG('f2', 'mid', 'd')}] AS legs, round(f1.price + f2.price, 2) AS totalPrice, 1 AS stops, f1.departureTime AS firstDeparture`;

const TWO_STOP_BRANCH = `
MATCH (o:Airport)-[:DEPARTURE]->(f1:Flight)-[:ARRIVAL]->(mid1:Airport)-[:DEPARTURE]->(f2:Flight)-[:ARRIVAL]->(mid2:Airport)-[:DEPARTURE]->(f3:Flight)-[:ARRIVAL]->(d:Airport)
WHERE ${AIRPORT_CONDITION('o', 'origin')} AND ${AIRPORT_CONDITION('d', 'destination')}
  AND ${BOOKABLE('f1')} AND ${BOOKABLE('f2')} AND ${BOOKABLE('f3')}
  AND f2.departureTime >= f1.arrivalTime + duration({minutes: ${MIN_LAYOVER_MINUTES}})
  AND f3.departureTime >= f2.arrivalTime + duration({minutes: ${MIN_LAYOVER_MINUTES}})
RETURN [${LEG('f1', 'o', 'mid1')}, ${LEG('f2', 'mid1', 'mid2')}, ${LEG('f3', 'mid2', 'd')}] AS legs, round(f1.price + f2.price + f3.price, 2) AS totalPrice, 2 AS stops, f1.departureTime AS firstDeparture`;

const BRANCHES_BY_MAX_STOPS = [
  [DIRECT_BRANCH],
  [DIRECT_BRANCH, ONE_STOP_BRANCH],
  [DIRECT_BRANCH, ONE_STOP_BRANCH, TWO_STOP_BRANCH],
];

function toNumber(value: unknown): number {
  return neo4j.isInt(value) ? value.toNumber() : (value as number);
}

function toJsDate(value: unknown): Date {
  return neo4j.isDateTime(value) ? value.toStandardDate() : (value as Date);
}

@Injectable()
export class Neo4jRouteGraphAdapter implements RouteGraphPort {
  constructor(private readonly neo4j: Neo4jService) {}

  async findCheapestRoutes(
    origin: string,
    destination: string,
    maxStops: number,
    limit: number,
    now: Date,
  ): Promise<CheapestRoute[]> {
    const clampedMaxStops = Math.min(Math.max(Math.trunc(maxStops), 0), 2);
    const branches = BRANCHES_BY_MAX_STOPS[clampedMaxStops];
    // ORDER BY/LIMIT after a bare UNION ALL binds only to the last branch,
    // not the combined result (a Cypher gotcha) — wrapping the branches in
    // a CALL subquery makes the final ORDER BY/LIMIT apply across all of
    // them, so itineraries are ranked regardless of their stop count.
    const query = `CALL {\n${branches.join('\nUNION ALL\n')}\n}\nRETURN legs, totalPrice, stops\nORDER BY totalPrice ASC, stops ASC, firstDeparture ASC\nLIMIT $limit`;

    const session = this.neo4j.getSession();
    try {
      const result = await session.run(query, {
        origin,
        destination,
        now: now.toISOString(),
        limit: neo4j.int(Math.max(Math.trunc(limit), 0)),
      });

      return result.records.map((record) => ({
        legs: (record.get('legs') as Array<Record<string, unknown>>).map(
          (leg): RouteLeg => ({
            flightId: leg.flightId as string,
            flightNumber: leg.flightNumber as string,
            origin: leg.origin as string,
            destination: leg.destination as string,
            departureTime: toJsDate(leg.departureTime),
            arrivalTime: toJsDate(leg.arrivalTime),
            price: toNumber(leg.price),
          }),
        ),
        totalPrice: toNumber(record.get('totalPrice')),
        stops: toNumber(record.get('stops')),
      }));
    } finally {
      await session.close();
    }
  }

  async updateAvailability(
    flightId: string,
    availableSeats: number,
    cheapestPrice: number | null,
  ): Promise<void> {
    // A sold-out flight keeps its last price: availableSeats = 0 already
    // excludes it from every search.
    const session = this.neo4j.getSession();
    try {
      await session.run(
        `MATCH (f:Flight {flightId: $flightId})
         SET f.availableSeats = $availableSeats,
             f.price = coalesce($cheapestPrice, f.price)`,
        {
          flightId,
          availableSeats: neo4j.int(availableSeats),
          cheapestPrice,
        },
      );
    } finally {
      await session.close();
    }
  }
}
