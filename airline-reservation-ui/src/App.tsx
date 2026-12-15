import { useEffect, useState, type MouseEvent } from 'react';
import { FlightSearch } from './components/FlightSearch';
import { FlightBooking } from './components/FlightBooking';
import { CheapFlights } from './components/CheapFlights';
import { BookingLookup } from './components/BookingLookup';

const CHEAP_FLIGHTS_PATH = '/cheap-flights';
const MY_BOOKING_PATH = '/my-booking';

export function App() {
  const [flightId, setFlightId] = useState<string | null>(null);
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // In-app navigation without a full reload. Modified clicks (new tab or
  // window) keep the browser's default behaviour.
  function navigate(e: MouseEvent<HTMLAnchorElement>, to: string) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (to !== window.location.pathname + window.location.search) {
      window.history.pushState(null, '', to);
    }
    setPath(window.location.pathname);
  }

  const onCheapFlights = path === CHEAP_FLIGHTS_PATH;
  const onMyBooking = path === MY_BOOKING_PATH;

  return (
    <div className="app">
      <header className="app-header">
        <h1>✈ Airline Reservation</h1>
      </header>
      <main>
        {onCheapFlights || onMyBooking ? (
          <>
            <nav className="page-nav">
              <a href="/" onClick={(e) => navigate(e, '/')}>
                ← Back to start
              </a>
            </nav>
            {onCheapFlights ? <CheapFlights /> : <BookingLookup />}
          </>
        ) : (
          <>
            <nav className="page-nav">
              <a href={CHEAP_FLIGHTS_PATH} onClick={(e) => navigate(e, CHEAP_FLIGHTS_PATH)}>
                Find cheap flights
              </a>
              <a href={MY_BOOKING_PATH} onClick={(e) => navigate(e, MY_BOOKING_PATH)}>
                My booking
              </a>
            </nav>
            <FlightSearch selectedFlightId={flightId} onSelect={setFlightId} />
            {flightId && <FlightBooking key={flightId} flightId={flightId} />}
          </>
        )}
      </main>
    </div>
  );
}
