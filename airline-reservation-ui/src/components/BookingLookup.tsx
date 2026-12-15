import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, errorMessage, type BookingDetails, type BookingStatus } from '../api';
import { formatDateTime, formatMinor } from '../format';

type Result =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'found'; booking: BookingDetails }
  | { kind: 'failed'; message: string };

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

function validate(reservationId: string, email: string): string[] {
  const errors: string[] = [];
  if (!reservationId) errors.push('Reservation ID is required.');
  if (!email) errors.push('Email is required.');
  return errors;
}

export function BookingLookup() {
  const [reservationId, setReservationId] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<Result>({ kind: 'idle' });

  // The reservation ID and email must never reach the page's URL.
  async function lookUp() {
    const trimmedId = reservationId.trim();
    const trimmedEmail = email.trim();
    const validationErrors = validate(trimmedId, trimmedEmail);
    setErrors(validationErrors);
    if (validationErrors.length > 0) return;

    setResult({ kind: 'loading' });
    try {
      const booking = await api.lookUpBooking(trimmedId, trimmedEmail);
      setResult({ kind: 'found', booking });
    } catch (err) {
      const notFound = err instanceof ApiError && err.status === 404;
      setResult({
        kind: 'failed',
        message: notFound
          ? 'No booking found. Check the reservation ID and email.'
          : `Lookup failed: ${errorMessage(err)}`,
      });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void lookUp();
  }

  const loading = result.kind === 'loading';

  return (
    <section className="panel">
      <h2>My booking</h2>
      <form className="search-form" onSubmit={onSubmit} noValidate>
        <label className="grow">
          Reservation ID
          <input
            value={reservationId}
            onChange={(e) => setReservationId(e.target.value)}
            required
          />
        </label>
        <label className="grow">
          Email
          <input
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Finding…' : 'Find booking'}
        </button>
      </form>

      {errors.length > 0 && (
        <ul className="form-errors" role="alert">
          {errors.map((message) => (
            <li key={message} className="error">
              {message}
            </li>
          ))}
        </ul>
      )}

      {result.kind === 'failed' && (
        <p className="error" role="alert">
          {result.message}
        </p>
      )}

      {result.kind === 'found' && <Booking booking={result.booking} />}
    </section>
  );
}

function Booking({ booking }: { booking: BookingDetails }) {
  const { flight, paymentDeadline } = booking;
  const deadlinePassed = useDeadlinePassed(
    booking.status === 'PENDING' ? paymentDeadline : null,
  );
  const status = deadlinePassed ? 'EXPIRED' : booking.status;

  return (
    <section className="booking-details" aria-label="Booking details">
      <dl>
        <div>
          <dt>Reservation ID</dt>
          <dd>
            <code>{booking.reservationId}</code>
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{STATUS_LABELS[status]}</dd>
        </div>
        <div>
          <dt>Total price</dt>
          <dd>{formatMinor(booking.totalPriceAmount, booking.totalPriceCurrency)}</dd>
        </div>
        <div>
          <dt>Flight</dt>
          <dd>{flight.flightNumber}</dd>
        </div>
        <div>
          <dt>Route</dt>
          <dd>
            {flight.origin} → {flight.destination}
          </dd>
        </div>
        <div>
          <dt>Departure</dt>
          <dd>{formatDateTime(flight.departureTime)}</dd>
        </div>
        <div>
          <dt>Arrival</dt>
          <dd>{formatDateTime(flight.arrivalTime)}</dd>
        </div>
      </dl>

      {paymentDeadline !== null && !deadlinePassed && (
        <p className="payment-deadline">Pay by {formatDateTime(paymentDeadline)}</p>
      )}

      <table>
        <caption>Passengers</caption>
        <thead>
          <tr>
            <th scope="col">First name</th>
            <th scope="col">Last name</th>
            <th scope="col">Seat</th>
            <th scope="col">Seat price</th>
          </tr>
        </thead>
        <tbody>
          {booking.passengers.map((passenger) => (
            <tr key={passenger.seatNumber}>
              <td>{passenger.firstName}</td>
              <td>{passenger.lastName}</td>
              <td>{passenger.seatNumber}</td>
              <td>{formatMinor(passenger.priceAmount, passenger.priceCurrency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Turns true once the deadline is reached, checking every second until then. */
function useDeadlinePassed(deadline: string | null): boolean {
  const [now, setNow] = useState(() => Date.now());
  const passed = deadline !== null && now >= new Date(deadline).getTime();
  const waiting = deadline !== null && !passed;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  return passed;
}
