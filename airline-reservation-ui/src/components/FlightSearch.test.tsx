import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, type FlightSearchResult } from '../api';
import { FlightSearch } from './FlightSearch';

const flight: FlightSearchResult = {
  flightId: 'flight-1',
  flightNumber: 'AA100',
  airlineName: 'American Airlines',
  origin: { iata: 'JFK', name: 'John F Kennedy', city: 'New York', country: 'United States' },
  destination: { iata: 'LAX', name: 'Los Angeles', city: 'Los Angeles', country: 'United States' },
  departureTime: '2027-01-10T09:00:00.000Z',
  arrivalTime: '2027-01-10T15:00:00.000Z',
  startingPrice: 199,
  totalAvailableSeats: 12,
};

describe('FlightSearch', () => {
  it('searches with upper-cased airport codes and selects the clicked flight', async () => {
    const searchFlights = vi.spyOn(api, 'searchFlights').mockResolvedValue([flight]);
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<FlightSearch selectedFlightId={null} onSelect={onSelect} />);

    await user.type(screen.getByLabelText('From'), ' jfk');
    await user.type(screen.getByLabelText('To'), 'lax');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.click(await screen.findByRole('button', { name: /AA100/ }));

    expect(searchFlights).toHaveBeenCalledWith({
      origin: 'JFK',
      destination: 'LAX',
      date: '',
      q: '',
      minSeats: 1,
    });
    expect(onSelect).toHaveBeenCalledWith('flight-1');
  });

  it('says so when no flights match', async () => {
    vi.spyOn(api, 'searchFlights').mockResolvedValue([]);
    const user = userEvent.setup();
    render(<FlightSearch selectedFlightId={null} onSelect={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('No flights found.')).toBeInTheDocument();
  });

  it('shows the API error message', async () => {
    vi.spyOn(api, 'searchFlights').mockRejectedValue(new ApiError(503, 'Search is down'));
    const user = userEvent.setup();
    render(<FlightSearch selectedFlightId={null} onSelect={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Search is down')).toBeInTheDocument();
  });
});
