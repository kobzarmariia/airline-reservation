import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

// Non-strings pass through untouched so that @IsString() rejects them.
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// The formats aren't validated here: a malformed ID or email is answered like
// any other lookup that finds nothing.
export class LookUpReservationRequestDto {
  @ApiProperty({
    description:
      'Identifier of the reservation. Letter case and surrounding spaces are ignored.',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  readonly reservationId!: string;

  @ApiProperty({
    description:
      'Email of any passenger on the reservation. Letter case and surrounding spaces are ignored.',
    example: 'jane.doe@example.com',
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  readonly email!: string;
}
