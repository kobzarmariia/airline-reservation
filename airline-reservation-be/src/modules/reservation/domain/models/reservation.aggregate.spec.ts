import { it, describe, expect } from '@jest/globals';
import { Reservation } from './reservation.aggregate';
import { ReservationId } from '../value-objects/reservation-id.vo';
import { ReservationStatus } from '../value-objects/reservation-status.vo';
import { SeatAssignment } from '../value-objects/seat-assignment.vo';
import { PassengerInfo } from '../value-objects/passenger-info.vo';
import { Money } from '../value-objects/money.vo';

const DEADLINE = new Date('2026-12-01T12:00:00.000Z');
const BEFORE_DEADLINE = new Date(DEADLINE.getTime() - 1);
const AFTER_DEADLINE = new Date(DEADLINE.getTime() + 1);

function buildReservation(status = ReservationStatus.PENDING): Reservation {
  const seat = (seatNumber: string, email: string) =>
    SeatAssignment.create(
      seatNumber,
      PassengerInfo.create({ firstName: 'Ada', lastName: 'Lovelace', email }),
      Money.create(15000, 'USD'),
    );

  return Reservation.reconstitute({
    id: ReservationId.create(),
    flightId: 'flight-1',
    holdId: 'hold-1',
    seatAssignments: [
      seat('1A', 'ada@example.com'),
      seat('1B', 'grace@example.com'),
    ],
    totalPrice: Money.create(30000, 'USD'),
    status,
    holdExpiresAt: DEADLINE,
    paymentId: null,
    cancellationReason: null,
    version: 0,
  });
}

describe('Reservation', () => {
  describe('getStatusAt', () => {
    it.each([
      ['before the deadline', BEFORE_DEADLINE, ReservationStatus.PENDING],
      ['exactly at the deadline', DEADLINE, ReservationStatus.PENDING],
      ['after the deadline', AFTER_DEADLINE, ReservationStatus.EXPIRED],
    ])('reports a pending reservation %s', (_case, now, expected) => {
      expect(buildReservation().getStatusAt(now)).toBe(expected);
    });

    it.each([
      ReservationStatus.CONFIRMED,
      ReservationStatus.CANCELLED,
      ReservationStatus.EXPIRED,
    ])('keeps %s after the deadline', (status) => {
      expect(buildReservation(status).getStatusAt(AFTER_DEADLINE)).toBe(status);
    });

    it('does not change the stored status', () => {
      const reservation = buildReservation();

      reservation.getStatusAt(AFTER_DEADLINE);

      expect(reservation.getStatus()).toBe(ReservationStatus.PENDING);
      expect(reservation.pullDomainEvents()).toEqual([]);
    });
  });

  describe('hasPassengerWithEmail', () => {
    it.each(['ada@example.com', 'grace@example.com', '  GRACE@Example.com '])(
      'is true for "%s"',
      (email) => {
        expect(buildReservation().hasPassengerWithEmail(email)).toBe(true);
      },
    );

    it.each(['alan@example.com', 'ada@example', 'not-an-email', ''])(
      'is false for "%s"',
      (email) => {
        expect(buildReservation().hasPassengerWithEmail(email)).toBe(false);
      },
    );
  });
});
