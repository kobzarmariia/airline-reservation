import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { FlightRepositoryPort } from '../../domain/repositories/flight.repository.interface';
import { FLIGHT_REPOSITORY_PORT } from '../../domain/repositories/flight.repository.interface';
import { FlightId } from '../../domain/value-objects/flight-id.vo';
import { SeatsHeld } from '../../domain/events/seats-held.event';
import { SeatsReleased } from '../../domain/events/seats-released.event';
import { SeatsConfirmed } from '../../domain/events/seats-confirmed.event';
import type { RouteGraphPort } from '../../application/ports/route-graph.port';
import { ROUTE_GRAPH_PORT } from '../../application/ports/route-graph.port';

// Keeps the Neo4j route graph eventually consistent with the Mongo system of
// record, the same way SyncSearchIndexListener does for Elasticsearch: after
// every seat change it re-derives the flight's available seat count and
// cheapest available seat price and writes them to the flight's node.
@Injectable()
export class SyncRouteGraphListener {
  constructor(
    @Inject(FLIGHT_REPOSITORY_PORT)
    private readonly flightRepository: FlightRepositoryPort,
    @Inject(ROUTE_GRAPH_PORT)
    private readonly routeGraph: RouteGraphPort,
  ) {}

  @OnEvent('SeatsHeld')
  async onSeatsHeld(event: SeatsHeld): Promise<void> {
    await this.syncAvailability(event.flightId);
  }

  @OnEvent('SeatsReleased')
  async onSeatsReleased(event: SeatsReleased): Promise<void> {
    await this.syncAvailability(event.flightId);
  }

  @OnEvent('SeatsConfirmed')
  async onSeatsConfirmed(event: SeatsConfirmed): Promise<void> {
    await this.syncAvailability(event.flightId);
  }

  private async syncAvailability(flightId: string): Promise<void> {
    const flight = await this.flightRepository.findById(
      FlightId.create(flightId),
    );
    if (!flight) {
      return;
    }

    let availableSeats = 0;
    let cheapestPrice: number | null = null;
    for (const seat of flight.getSeats()) {
      if (!seat.isAvailable()) {
        continue;
      }
      availableSeats++;
      if (cheapestPrice === null || seat.price < cheapestPrice) {
        cheapestPrice = seat.price;
      }
    }

    await this.routeGraph.updateAvailability(
      flightId,
      availableSeats,
      cheapestPrice,
    );
  }
}
