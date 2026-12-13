import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage, type Itinerary } from '../api';
import { formatDateTime, formatUsd } from '../format';

const MAX_STOPS_CHOICES = [0, 1, 2] as const;
const DEFAULT_MAX_STOPS = 2;

interface Query {
  from: string;
  to: string;
  maxStops: number;
}

type Result =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; query: Query; itineraries: Itinerary[] }
  | { kind: 'failed'; message: string };

function parseMaxStops(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && raw !== '' && MAX_STOPS_CHOICES.some((c) => c === n)
    ? n
    : DEFAULT_MAX_STOPS;
}

function queryFromUrl(): Query {
  const params = new URLSearchParams(window.location.search);
  return {
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    maxStops: parseMaxStops(params.get('maxStops')),
  };
}

function validate(from: string, to: string): string[] {
  const errors: string[] = [];
  if (!from) errors.push('From is required.');
  if (!to) errors.push('To is required.');
  if (from && to && from.toLowerCase() === to.toLowerCase()) {
    errors.push('Origin and destination must be different.');
  }
  return errors;
}

export function CheapFlights() {
  const [initial] = useState(queryFromUrl);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [maxStops, setMaxStops] = useState(initial.maxStops);
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<Result>({ kind: 'idle' });
  // Only the latest search may set the result, so a slow earlier response
  // can't overwrite a newer one.
  const latestSearch = useRef(0);

  async function search(query: Query) {
    const trimmed = { ...query, from: query.from.trim(), to: query.to.trim() };
    const validationErrors = validate(trimmed.from, trimmed.to);
    setErrors(validationErrors);
    if (validationErrors.length > 0) return;

    // Keep the URL shareable and reloadable without adding a history entry,
    // so Back still leads to the page before this one.
    const qs = new URLSearchParams({
      from: trimmed.from,
      to: trimmed.to,
      maxStops: String(trimmed.maxStops),
    });
    window.history.replaceState(window.history.state, '', `?${qs.toString()}`);

    const id = ++latestSearch.current;
    setResult({ kind: 'loading' });
    try {
      const itineraries = await api.findCheapestRoutes(
        trimmed.from,
        trimmed.to,
        trimmed.maxStops,
      );
      if (id === latestSearch.current) {
        setResult({ kind: 'done', query: trimmed, itineraries });
      }
    } catch (err) {
      if (id === latestSearch.current) {
        setResult({ kind: 'failed', message: errorMessage(err) });
      }
    }
  }

  // A URL carrying a search runs it on arrival and on reload.
  useEffect(() => {
    if (initial.from || initial.to) void search(initial);
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void search({ from, to, maxStops });
  }

  const loading = result.kind === 'loading';

  return (
    <section className="panel cheap-flights">
      <h2>Find cheap flights</h2>
      <form className="search-form" onSubmit={onSubmit} noValidate>
        <label className="grow">
          From
          <input
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            placeholder="Airport, city or country"
            required
          />
        </label>
        <label className="grow">
          To
          <input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="Airport, city or country"
            required
          />
        </label>
        <label>
          Max stops
          <select value={maxStops} onChange={(e) => setMaxStops(Number(e.target.value))}>
            {MAX_STOPS_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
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
          Search failed: {result.message}
        </p>
      )}

      {result.kind === 'done' && result.itineraries.length === 0 && (
        <p className="muted">
          No itineraries found from {result.query.from} to {result.query.to} with up to{' '}
          {result.query.maxStops} stops.
          {result.query.maxStops < 2 && ' Try allowing more stops.'}
        </p>
      )}

      {result.kind === 'done' && result.itineraries.length > 0 && (
        <ol className="itinerary-list">
          {result.itineraries.map((itinerary) => (
            <li
              key={itinerary.legs.map((leg) => leg.flightId).join('+')}
              className="itinerary"
            >
              <div className="itinerary-header">
                <span>
                  {itinerary.stops === 0
                    ? 'Direct'
                    : `${itinerary.stops} ${itinerary.stops === 1 ? 'stop' : 'stops'}`}
                </span>
                <strong className="price">{formatUsd(itinerary.totalPrice)}</strong>
              </div>
              <ul className="leg-list">
                {itinerary.legs.map((leg) => (
                  <li key={leg.flightId} className="leg">
                    <span className="leg-number">{leg.flightNumber}</span>
                    <span className="leg-route">
                      <strong>{leg.origin}</strong> → <strong>{leg.destination}</strong>
                    </span>
                    <span>
                      {formatDateTime(leg.departureTime)} → {formatDateTime(leg.arrivalTime)}
                    </span>
                    <span className="leg-price">{formatUsd(leg.price)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
