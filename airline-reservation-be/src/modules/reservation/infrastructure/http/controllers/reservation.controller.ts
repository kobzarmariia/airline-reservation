import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CreateReservationCommand } from '../../../application/commands/create-reservation/create-reservation.command';
import { CreateReservationResult } from '../../../application/commands/create-reservation/create-reservation.result';
import { ConfirmReservationCommand } from '../../../application/commands/confirm-reservation/confirm-reservation.command';
import { ConfirmReservationResult } from '../../../application/commands/confirm-reservation/confirm-reservation.result';
import { CancelReservationCommand } from '../../../application/commands/cancel-reservation/cancel-reservation.command';
import { CancelReservationResult } from '../../../application/commands/cancel-reservation/cancel-reservation.result';
import { LookUpReservationQuery } from '../../../application/queries/look-up-reservation/look-up-reservation.query';
import { BookingDetailsDto } from '../../../application/queries/look-up-reservation/booking-details.dto';
import { CreateReservationRequestDto } from '../dtos/create-reservation-request.dto';
import { CreateReservationResponseDto } from '../dtos/create-reservation-response.dto';
import { ConfirmReservationRequestDto } from '../dtos/confirm-reservation-request.dto';
import { ConfirmReservationResponseDto } from '../dtos/confirm-reservation-response.dto';
import { CancelReservationRequestDto } from '../dtos/cancel-reservation-request.dto';
import { LookUpReservationRequestDto } from '../dtos/look-up-reservation-request.dto';

@ApiTags('reservations')
@Controller('reservations')
export class ReservationController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a reservation for an existing seat hold.',
  })
  @ApiCreatedResponse({
    description: 'The reservation was successfully created.',
    type: CreateReservationResponseDto,
  })
  async create(
    @Body() dto: CreateReservationRequestDto,
  ): Promise<CreateReservationResponseDto> {
    const result = await this.commandBus.execute<
      CreateReservationCommand,
      CreateReservationResult
    >(
      new CreateReservationCommand({
        flightId: dto.flightId,
        holdId: dto.holdId,
        seatAssignments: dto.seatAssignments.map((assignment) => ({
          seatNumber: assignment.seatNumber,
          passenger: {
            firstName: assignment.passenger.firstName,
            lastName: assignment.passenger.lastName,
            email: assignment.passenger.email,
            passportNumber: assignment.passenger.passportNumber,
          },
        })),
      }),
    );

    return new CreateReservationResponseDto({
      reservationId: result.reservationId,
      status: result.status,
      totalPriceAmount: result.totalPrice.amount,
      totalPriceCurrency: result.totalPrice.currency,
      holdExpiresAt: result.holdExpiresAt.toISOString(),
    });
  }

  // A POST although it only reads: the reservation ID and email must stay out
  // of the URL.
  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Look up a booking by reservation ID and passenger email.',
  })
  @ApiOkResponse({
    description: 'The booking with its flight and passengers.',
    type: BookingDetailsDto,
  })
  @ApiBadRequestResponse({
    description: 'A field is missing, not a string, or blank.',
  })
  @ApiNotFoundResponse({
    description: 'No booking matches the reservation ID and email.',
  })
  @ApiInternalServerErrorResponse({
    description: "The booking's flight details could not be read.",
  })
  async lookUp(
    @Body() dto: LookUpReservationRequestDto,
  ): Promise<BookingDetailsDto> {
    return this.queryBus.execute<LookUpReservationQuery, BookingDetailsDto>(
      new LookUpReservationQuery({
        reservationId: dto.reservationId,
        email: dto.email,
      }),
    );
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm a reservation by charging payment for it.',
  })
  @ApiParam({ name: 'id', description: 'Identifier of the reservation.' })
  @ApiOkResponse({
    description: 'The reservation was successfully confirmed.',
    type: ConfirmReservationResponseDto,
  })
  async confirm(
    @Param('id') id: string,
    @Body() dto: ConfirmReservationRequestDto,
  ): Promise<ConfirmReservationResponseDto> {
    const result = await this.commandBus.execute<
      ConfirmReservationCommand,
      ConfirmReservationResult
    >(
      new ConfirmReservationCommand({
        reservationId: id,
        paymentMethodToken: dto.paymentMethodToken,
      }),
    );

    return new ConfirmReservationResponseDto({
      reservationId: result.reservationId,
      status: result.status,
      paymentId: result.paymentId,
    });
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a reservation.' })
  @ApiParam({ name: 'id', description: 'Identifier of the reservation.' })
  @ApiNoContentResponse({
    description: 'The reservation was successfully cancelled.',
  })
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelReservationRequestDto,
  ): Promise<void> {
    await this.commandBus.execute<
      CancelReservationCommand,
      CancelReservationResult
    >(new CancelReservationCommand({ reservationId: id, reason: dto.reason }));
  }
}
