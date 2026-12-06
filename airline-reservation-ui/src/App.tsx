import { useState } from 'react';
import { FlightSearch } from './components/FlightSearch';
import { FlightBooking } from './components/FlightBooking';

export function App() {
  const [flightId, setFlightId] = useState<string | null>(null);

  return (
    <div className="app">
      <header className="app-header">
        <h1>✈ Airline Reservation</h1>
      </header>
      <main>
        <FlightSearch selectedFlightId={flightId} onSelect={setFlightId} />
        {flightId && <FlightBooking key={flightId} flightId={flightId} />}
      </main>
    </div>
  );
}
