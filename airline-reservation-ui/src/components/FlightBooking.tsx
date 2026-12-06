import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  api,
  errorMessage,
  type ConfirmReservationResponse,
  type CreateReservationResponse,
  type FlightSeatMap,
  type HoldSeatsResponse,
  type PassengerInfo,
} from '../api';
import { formatCountdown, formatDateTime, formatMinor, secondsUntil } from '../format';
import { SeatMap } from './SeatMap';

type Step =
  | { kind: 'select' }
  | { kind: 'held'; hold: HoldSeatsResponse }
  | { kind: 'reserved'; hold: HoldSeatsResponse; reservation: CreateReservationResponse }
  | {
      kind: 'confirmed';
      hold: HoldSeatsResponse;
      reservation: CreateReservationResponse;
      confirmation: ConfirmReservationResponse;
    };

const emptyPassenger = (): PassengerInfo => ({
  firstName: '',
  lastName: '',
  email: '',
  passportNumber: '',
});

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function FlightBooking({ flightId }: { flightId: string }) {
  const [seatMap, setSeatMap] = useState<FlightSeatMap | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [step, setStep] = useState<Step>({ kind: 'select' });
  const [passengers, setPassengers] = useState<Record<string, PassengerInfo>>({});
  const [paymentToken, setPaymentToken] = useState('tok_visa');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSeatMap(await api.getSeatMap(flightId));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, [flightId]);

  // Reset everything when switching flights.
  useEffect(() => {
    setSeatMap(null);
    setSelected(new Set());
    setStep({ kind: 'select' });
    setPassengers({});
    setActionError(null);
    void refresh();
  }, [refresh]);

  // Poll the seat map while choosing so other users' holds show up.
  useEffect(() => {
    if (step.kind !== 'select') return;
    const t = setInterval(() => void refresh(), 10_000);
    return () => clearInterval(t);
  }, [step.kind, refresh]);

  const hold = step.kind === 'select' ? null : step.hold;
  const now = useNow(step.kind === 'held' || step.kind === 'reserved');
  const remaining = hold ? secondsUntil(hold.expiresAt, now) : 0;
  const holdExpired = (step.kind === 'held' || step.kind === 'reserved') && remaining === 0;

  const ownHeld = useMemo(() => new Set(hold?.seatNumbers ?? []), [hold]);
  const priceBySeat = useMemo(
    () => new Map(seatMap?.seats.map((s) => [s.seatNumber, s]) ?? []),
    [seatMap],
  );
  const selectedList = [...selected].sort(compareSeats);
  const selectedTotal = selectedList.reduce((sum, n) => sum + (priceBySeat.get(n)?.price ?? 0), 0);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function toggleSeat(seatNumber: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(seatNumber)) next.delete(seatNumber);
      else next.add(seatNumber);
      return next;
    });
  }

  const holdSeats = () =>
    run(async () => {
      try {
        const res = await api.holdSeats(flightId, selectedList);
        setPassengers(Object.fromEntries(res.seatNumbers.map((n) => [n, emptyPassenger()])));
        setStep({ kind: 'held', hold: res });
        setSelected(new Set());
      } finally {
        await refresh();
      }
    });

  const releaseHold = () =>
    run(async () => {
      if (!hold) return;
      await api.releaseHold(flightId, hold.holdId);
      startOver();
      await refresh();
    });

  const createReservation = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== 'held') return;
    return run(async () => {
      const reservation = await api.createReservation({
        flightId,
        holdId: step.hold.holdId,
        seatAssignments: step.hold.seatNumbers.map((seatNumber) => {
          const p = passengers[seatNumber];
          return {
            seatNumber,
            passenger: {
              firstName: p.firstName.trim(),
              lastName: p.lastName.trim(),
              email: p.email.trim(),
              ...(p.passportNumber?.trim() ? { passportNumber: p.passportNumber.trim() } : {}),
            },
          };
        }),
      });
      setStep({ kind: 'reserved', hold: step.hold, reservation });
    });
  };

  const confirm = () =>
    run(async () => {
      if (step.kind !== 'reserved') return;
      const confirmation = await api.confirmReservation(
        step.reservation.reservationId,
        paymentToken.trim(),
      );
      setStep({ ...step, kind: 'confirmed', confirmation });
      await refresh();
    });

  const cancelReservation = () =>
    run(async () => {
      if (step.kind !== 'reserved') return;
      await api.cancelReservation(step.reservation.reservationId, 'Cancelled by customer from UI.');
      startOver();
      await refresh();
    });

  function startOver() {
    setStep({ kind: 'select' });
    setSelected(new Set());
    setPassengers({});
    setActionError(null);
  }

  function updatePassenger(seat: string, field: keyof PassengerInfo, value: string) {
    setPassengers((prev) => ({ ...prev, [seat]: { ...prev[seat], [field]: value } }));
  }

  if (loadError && !seatMap) return <section className="panel error">{loadError}</section>;
  if (!seatMap) return <section className="panel muted">Loading seat map…</section>;

  return (
    <section className="panel booking">
      <header className="booking-header">
        <div>
          <h2>
            {seatMap.flightNumber}: {seatMap.origin} → {seatMap.destination}
          </h2>
          <p className="muted">Departs {formatDateTime(seatMap.departureTime)}</p>
        </div>
        <div className="stats">
          <span><b>{seatMap.availableSeats}</b> available</span>
          <span><b>{seatMap.heldSeats}</b> held</span>
          <span><b>{seatMap.occupiedSeats}</b> occupied</span>
          <button type="button" className="link" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
      </header>

      <div className="booking-body">
        <SeatMap
          seatMap={seatMap}
          selected={selected}
          ownHeld={ownHeld}
          disabled={step.kind !== 'select' || busy}
          onToggle={toggleSeat}
        />

        <aside className="booking-side">
          {actionError && <p className="error">{actionError}</p>}

          {step.kind === 'select' && (
            <>
              <h3>Your seats</h3>
              {selectedList.length === 0 ? (
                <p className="muted">Click available seats on the map to select them.</p>
              ) : (
                <>
                  <ul className="seat-summary">
                    {selectedList.map((n) => {
                      const s = priceBySeat.get(n);
                      return (
                        <li key={n}>
                          <span>{n}</span>
                          <span className="muted">{s?.cabinClass}</span>
                          <span>{s?.price}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="total">Total: {selectedTotal}</p>
                  <button type="button" onClick={holdSeats} disabled={busy}>
                    {busy ? 'Holding…' : `Hold ${selectedList.length} seat${selectedList.length > 1 ? 's' : ''}`}
                  </button>
                </>
              )}
            </>
          )}

          {(step.kind === 'held' || step.kind === 'reserved') && (
            <p className={`countdown${remaining < 60 ? ' urgent' : ''}`}>
              {holdExpired ? 'Hold expired' : `Seats held for ${formatCountdown(remaining)}`}
            </p>
          )}

          {step.kind === 'held' && (
            <form onSubmit={createReservation} className="passenger-form">
              <h3>Passengers</h3>
              {step.hold.seatNumbers.map((seat) => {
                const p = passengers[seat] ?? emptyPassenger();
                return (
                  <fieldset key={seat}>
                    <legend>Seat {seat}</legend>
                    <input required placeholder="First name" value={p.firstName}
                      onChange={(e) => updatePassenger(seat, 'firstName', e.target.value)} />
                    <input required placeholder="Last name" value={p.lastName}
                      onChange={(e) => updatePassenger(seat, 'lastName', e.target.value)} />
                    <input required type="email" placeholder="Email" value={p.email}
                      onChange={(e) => updatePassenger(seat, 'email', e.target.value)} />
                    <input placeholder="Passport number (optional)" value={p.passportNumber}
                      onChange={(e) => updatePassenger(seat, 'passportNumber', e.target.value)} />
                  </fieldset>
                );
              })}
              <div className="actions">
                <button type="submit" disabled={busy || holdExpired}>
                  {busy ? 'Reserving…' : 'Reserve'}
                </button>
                <button type="button" className="secondary" onClick={releaseHold} disabled={busy}>
                  Release seats
                </button>
              </div>
            </form>
          )}

          {step.kind === 'reserved' && (
            <div className="payment">
              <h3>Payment</h3>
              <p>
                Reservation <code>{step.reservation.reservationId.slice(0, 8)}</code> ·{' '}
                {step.reservation.status}
              </p>
              <p className="total">
                Total:{' '}
                {formatMinor(step.reservation.totalPriceAmount, step.reservation.totalPriceCurrency)}
              </p>
              <label>
                Payment token
                <input value={paymentToken} onChange={(e) => setPaymentToken(e.target.value)} />
              </label>
              <p className="hint muted">
                Mock gateway: <code>tok_visa</code> succeeds, <code>tok_fail</code> is declined.
              </p>
              <div className="actions">
                <button type="button" onClick={confirm} disabled={busy || holdExpired || !paymentToken.trim()}>
                  {busy ? 'Paying…' : 'Pay & confirm'}
                </button>
                <button type="button" className="secondary" onClick={cancelReservation} disabled={busy}>
                  Cancel reservation
                </button>
              </div>
            </div>
          )}

          {step.kind === 'confirmed' && (
            <div className="confirmed">
              <h3>Booked ✓</h3>
              <p>Seats {step.hold.seatNumbers.join(', ')} are yours.</p>
              <p className="muted">
                Reservation <code>{step.confirmation.reservationId}</code>
                <br />
                Payment <code>{step.confirmation.paymentId}</code>
              </p>
              <button type="button" onClick={startOver}>
                Book more seats
              </button>
            </div>
          )}

          {holdExpired && (
            <button type="button" className="secondary" onClick={() => { startOver(); void refresh(); }}>
              Start over
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}

function compareSeats(a: string, b: string): number {
  const ra = parseInt(a, 10);
  const rb = parseInt(b, 10);
  return ra !== rb ? ra - rb : a.localeCompare(b);
}
