import { ApiProperty } from '@nestjs/swagger';
import { ReservationStatus } from '../../../domain/value-objects/reservation-status.vo';

export class BookingFlightDto {
  @ApiProperty({ description: 'Flight number.', example: 'AA1234' })
  readonly flightNumber: string;

  @ApiProperty({ description: 'Origin airport (IATA code).', example: 'JFK' })
  readonly origin: string;

  @ApiProperty({
    description: 'Destination airport (IATA code).',
    example: 'LAX',
  })
  readonly destination: string;

  @ApiProperty({
    description: 'ISO 8601 departure timestamp.',
    example: '2026-09-01T14:30:00.000Z',
  })
  readonly departureTime: string;

  @ApiProperty({
    description: 'ISO 8601 arrival timestamp.',
    example: '2026-09-01T20:45:00.000Z',
  })
  readonly arrivalTime: string;

  constructor(props: {
    flightNumber: string;
    origin: string;
    destination: string;
    departureTime: string;
    arrivalTime: string;
  }) {
    this.flightNumber = props.flightNumber;
    this.origin = props.origin;
    this.destination = props.destination;
    this.departureTime = props.departureTime;
    this.arrivalTime = props.arrivalTime;
  }
}

export class BookingPassengerDto {
  @ApiProperty({ description: "Passenger's first name.", example: 'Jane' })
  readonly firstName: string;

  @ApiProperty({ description: "Passenger's last name.", example: 'Doe' })
  readonly lastName: string;

  @ApiProperty({ description: 'Seat number.', example: '12A' })
  readonly seatNumber: string;

  @ApiProperty({
    description: 'Price of the seat, in minor currency units.',
    example: 24900,
  })
  readonly priceAmount: number;

  @ApiProperty({ description: 'Currency of the seat price.', example: 'USD' })
  readonly priceCurrency: string;

  constructor(props: {
    firstName: string;
    lastName: string;
    seatNumber: string;
    priceAmount: number;
    priceCurrency: string;
  }) {
    this.firstName = props.firstName;
    this.lastName = props.lastName;
    this.seatNumber = props.seatNumber;
    this.priceAmount = props.priceAmount;
    this.priceCurrency = props.priceCurrency;
  }
}

export class BookingDetailsDto {
  @ApiProperty({
    description: 'Identifier of the reservation.',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  readonly reservationId: string;

  @ApiProperty({
    description:
      'Status of the reservation. A PENDING reservation past its payment deadline is returned as EXPIRED.',
    enum: ReservationStatus,
    example: ReservationStatus.PENDING,
  })
  readonly status: ReservationStatus;

  @ApiProperty({
    description:
      'ISO 8601 timestamp until which the reservation can be paid. Null unless the status is PENDING.',
    type: String,
    nullable: true,
    example: '2026-08-25T12:45:00.000Z',
  })
  readonly paymentDeadline: string | null;

  @ApiProperty({
    description: 'Total price of the reservation, in minor currency units.',
    example: 49800,
  })
  readonly totalPriceAmount: number;

  @ApiProperty({ description: 'Currency of the total price.', example: 'USD' })
  readonly totalPriceCurrency: string;

  @ApiProperty({
    description: 'Flight the reservation is for.',
    type: BookingFlightDto,
  })
  readonly flight: BookingFlightDto;

  @ApiProperty({
    description:
      'Passengers with their seats, in the order the seats were reserved.',
    type: [BookingPassengerDto],
  })
  readonly passengers: BookingPassengerDto[];

  constructor(props: {
    reservationId: string;
    status: ReservationStatus;
    paymentDeadline: string | null;
    totalPriceAmount: number;
    totalPriceCurrency: string;
    flight: BookingFlightDto;
    passengers: BookingPassengerDto[];
  }) {
    this.reservationId = props.reservationId;
    this.status = props.status;
    this.paymentDeadline = props.paymentDeadline;
    this.totalPriceAmount = props.totalPriceAmount;
    this.totalPriceCurrency = props.totalPriceCurrency;
    this.flight = props.flight;
    this.passengers = props.passengers;
  }
}
