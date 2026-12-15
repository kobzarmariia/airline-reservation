// Takes no arguments on purpose: the message must not reveal which of the two
// values was wrong, nor echo either of them.
export class BookingNotFoundException extends Error {
  constructor() {
    super('No booking found for this reservation ID and email.');
    this.name = 'BookingNotFoundException';
  }
}
