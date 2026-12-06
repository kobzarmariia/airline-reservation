import { useState, type FormEvent } from 'react';
import { api, errorMessage, type FlightSearchResult } from '../api';
import { formatDateTime } from '../format';

interface Props {
  selectedFlightId: string | null;
  onSelect: (flightId: string) => void;
}

export function FlightSearch({ selectedFlightId, onSelect }: Props) {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<FlightSearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e?: FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      setResults(
        await api.searchFlights({
          origin: origin.trim().toUpperCase(),
          destination: destination.trim().toUpperCase(),
          date,
          q: q.trim(),
          minSeats: 1,
        }),
      );
    } catch (err) {
      setError(errorMessage(err));
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel">
      <h2>Find a flight</h2>
      <form className="search-form" onSubmit={search}>
        <label>
          From
          <input
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="JFK"
            maxLength={4}
          />
        </label>
        <label>
          To
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="LAX"
            maxLength={4}
          />
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="grow">
          City, country or airline
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paris" />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {results && results.length === 0 && <p className="muted">No flights found.</p>}

      {results && results.length > 0 && (
        <ul className="flight-list">
          {results.map((f) => (
            <li key={f.flightId}>
              <button
                type="button"
                className={`flight-card${f.flightId === selectedFlightId ? ' selected' : ''}`}
                onClick={() => onSelect(f.flightId)}
              >
                <div className="flight-route">
                  <strong>{f.origin.iata}</strong> → <strong>{f.destination.iata}</strong>
                  <span className="muted">
                    {' '}
                    {f.origin.city} → {f.destination.city}
                  </span>
                </div>
                <div className="flight-meta">
                  <span>
                    {f.airlineName} · {f.flightNumber}
                  </span>
                  <span>{formatDateTime(f.departureTime)}</span>
                  <span>{f.totalAvailableSeats} seats left</span>
                  <span className="price">from {f.startingPrice}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
